import { setTimeout } from "node:timers/promises";
import type {
  Annotation,
  GithubClient,
  Job,
  Repository,
  WorkflowRun,
} from "./github-client.ts";

const apiUrl = "https://api.github.com";
const maximumTries = 3;
const retryDelay = 1000;

const validate = <T>(
  value: unknown,
  isValid: (value: unknown) => value is T,
  name: string,
): T => {
  if (!isValid(value)) {
    throw new TypeError(`Invalid ${name} in GitHub API response`);
  }

  return value;
};

const field = <T>(
  value: unknown,
  key: string,
  isValid: (value: unknown) => value is T,
): T =>
  validate(
    typeof value === "object" && value !== null
      ? Reflect.get(value, key)
      : undefined,
    isValid,
    `${key} field`,
  );

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);
const isBoolean = (value: unknown) => typeof value === "boolean";
const isNumber = (value: unknown) => typeof value === "number";
const isString = (value: unknown) => typeof value === "string";
const isNullableString = (value: unknown) => value === null || isString(value);

const decodeRepository = (value: unknown): Repository => ({
  archived: field(value, "archived", isBoolean),
  fullName: field(value, "full_name", isString),
});

const decodeWorkflowRun = (value: unknown): WorkflowRun => ({
  attempt: field(value, "run_attempt", isNumber),
  event: field(value, "event", isString),
  headBranch: field(value, "head_branch", isNullableString),
  id: field(value, "id", isNumber),
  workflowId: field(value, "workflow_id", isNumber),
  workflowPath: field(value, "path", isString),
});

const decodeJob = (value: unknown): Job => ({
  conclusion: field(value, "conclusion", isNullableString),
  id: field(value, "id", isNumber),
});

const decodeAnnotation = (value: unknown): Annotation => ({
  message: field(value, "message", isNullableString),
});

export const createRestGithubClient = (
  token: string,
  {
    fetch = globalThis.fetch,
    sleep = setTimeout,
  }: {
    fetch?: typeof globalThis.fetch;
    sleep?: (milliseconds: number) => Promise<unknown>;
  } = {},
): GithubClient => {
  const request = async (
    method: string,
    url: string,
    tries = 1,
  ): Promise<Response> => {
    const retryable = method === "GET" && tries < maximumTries;
    const response = await fetch(new URL(url, apiUrl), {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token}`,
        "x-github-api-version": "2026-03-10",
      },
      method,
    }).catch((error: unknown) => {
      if (retryable) {
        return undefined;
      }

      throw error;
    });

    if (!response || (retryable && response.status >= 500)) {
      await sleep(retryDelay * 2 ** (tries - 1));
      return request(method, url, tries + 1);
    }

    if (!response.ok) {
      throw new Error(
        `${method} ${url} failed with status ${response.status}: ${await response.text()}`,
      );
    }

    return response;
  };

  const list = async <T>(
    url: string,
    getItems: (body: unknown) => unknown[],
    decode: (value: unknown) => T,
  ): Promise<T[]> => {
    const response = await request("GET", url);
    const nextUrl = response.headers
      .get("link")
      ?.match(/<([^>]+)>;\s*rel="next"/)?.[1];

    return [
      ...getItems(await response.json()).map(decode),
      ...(nextUrl ? await list(nextUrl, getItems, decode) : []),
    ];
  };

  return {
    getLatestRun: async (repository, { event, headBranch, workflowId }) =>
      field(
        await (
          await request(
            "GET",
            `/repos/${repository}/actions/workflows/${workflowId}/runs?${new URLSearchParams(
              [
                ...(headBranch === null ? [] : [["branch", headBranch]]),
                ["event", event],
                ["per_page", "1"],
              ],
            )}`,
          )
        ).json(),
        "workflow_runs",
        isArray,
      )
        .map(decodeWorkflowRun)
        .at(0),
    listAnnotations: (repository, jobId) =>
      list(
        `/repos/${repository}/check-runs/${jobId}/annotations?per_page=100`,
        (body) => validate(body, isArray, "annotations"),
        decodeAnnotation,
      ),
    listCancelledRuns: (repository, createdSince) =>
      list(
        `/repos/${repository}/actions/runs?${new URLSearchParams([
          ["created", `>=${createdSince.toISOString()}`],
          ["per_page", "100"],
          ["status", "cancelled"],
        ])}`,
        (body) => field(body, "workflow_runs", isArray),
        decodeWorkflowRun,
      ),
    listJobs: (repository, { attempt, id }) =>
      list(
        // GitHub often answers larger pages of jobs with status 502.
        `/repos/${repository}/actions/runs/${id}/attempts/${attempt}/jobs?per_page=50`,
        (body) => field(body, "jobs", isArray),
        decodeJob,
      ),
    listRepositories: () =>
      list(
        "/installation/repositories?per_page=100",
        (body) => field(body, "repositories", isArray),
        decodeRepository,
      ),
    rerunFailedJobs: async (repository, runId) => {
      await request(
        "POST",
        `/repos/${repository}/actions/runs/${runId}/rerun-failed-jobs`,
      );
    },
  };
};
