// biome-ignore-all lint/style/useNamingConvention: External API
import assert from "node:assert/strict";
import { it, mock } from "node:test";
import { createRestGithubClient } from "./rest-github-client.ts";

const createClientWithResponses = (
  responses: [
    string,
    (
      | { body: unknown; headers?: Record<string, string>; status?: number }
      | Error
    ),
  ][],
) => {
  const pendingResponses = [...responses];
  const fetch = mock.fn<typeof globalThis.fetch>(async (input) => {
    const index = pendingResponses.findIndex(([url]) => url === String(input));
    const response = pendingResponses[index]?.[1];

    if (!response) {
      throw new Error(`Unexpected request to ${String(input)}`);
    }

    pendingResponses.splice(index, 1);

    if (response instanceof Error) {
      throw response;
    }

    return new Response(JSON.stringify(response.body), {
      headers: response.headers,
      status: response.status,
    });
  });
  const sleep = mock.fn<(milliseconds: number) => Promise<unknown>>(
    async () => {},
  );

  return {
    fetch,
    github: createRestGithubClient("token", { fetch, sleep }),
    sleep,
  };
};

const runBody = {
  event: "push",
  head_branch: "main",
  id: 42,
  path: ".github/workflows/test.yaml",
  run_attempt: 2,
  workflow_id: 7,
};

const run = {
  attempt: 2,
  event: "push",
  headBranch: "main",
  id: 42,
  workflowId: 7,
  workflowPath: ".github/workflows/test.yaml",
};

const annotationsUrl =
  "https://api.github.com/repos/foo/bar/check-runs/1/annotations?per_page=100";
const jobsUrl =
  "https://api.github.com/repos/foo/bar/actions/runs/42/attempts/2/jobs?per_page=50";
const rerunUrl =
  "https://api.github.com/repos/foo/bar/actions/runs/42/rerun-failed-jobs";

it("lists repositories of an installation", async () => {
  const { github } = createClientWithResponses([
    [
      "https://api.github.com/installation/repositories?per_page=100",
      {
        body: {
          repositories: [{ archived: false, full_name: "foo/bar" }],
          total_count: 2,
        },
        headers: {
          link: '<https://api.github.com/installation/repositories?per_page=100&page=2>; rel="next", <https://api.github.com/installation/repositories?per_page=100&page=2>; rel="last"',
        },
      },
    ],
    [
      "https://api.github.com/installation/repositories?per_page=100&page=2",
      {
        body: { repositories: [{ archived: true, full_name: "foo/baz" }] },
        headers: {
          link: '<https://api.github.com/installation/repositories?per_page=100&page=1>; rel="prev", <https://api.github.com/installation/repositories?per_page=100&page=1>; rel="first"',
        },
      },
    ],
  ]);

  assert.deepEqual(await github.listRepositories(), [
    { archived: false, fullName: "foo/bar" },
    { archived: true, fullName: "foo/baz" },
  ]);
});

it("lists cancelled runs created since a time", async () => {
  const { github } = createClientWithResponses([
    [
      "https://api.github.com/repos/foo/bar/actions/runs?created=%3E%3D2027-01-01T00%3A00%3A00.000Z&per_page=100&status=cancelled",
      { body: { workflow_runs: [runBody] } },
    ],
  ]);

  assert.deepEqual(
    await github.listCancelledRuns("foo/bar", new Date("2027-01-01T00:00:00Z")),
    [run],
  );
});

it("gets the latest run of a workflow on a branch for an event", async () => {
  const { github } = createClientWithResponses([
    [
      "https://api.github.com/repos/foo/bar/actions/workflows/7/runs?branch=dependabot%2Fnpm_and_yarn%2Ffoo%2Bbar&event=pull_request&per_page=1",
      { body: { workflow_runs: [runBody] } },
    ],
  ]);

  assert.deepEqual(
    await github.getLatestRun("foo/bar", {
      event: "pull_request",
      headBranch: "dependabot/npm_and_yarn/foo+bar",
      workflowId: 7,
    }),
    run,
  );
});

it("gets the latest run of a workflow without a branch for an event", async () => {
  const { github } = createClientWithResponses([
    [
      "https://api.github.com/repos/foo/bar/actions/workflows/7/runs?event=push&per_page=1",
      { body: { workflow_runs: [{ ...runBody, head_branch: null }] } },
    ],
  ]);

  assert.deepEqual(
    await github.getLatestRun("foo/bar", {
      event: "push",
      headBranch: null,
      workflowId: 7,
    }),
    { ...run, headBranch: null },
  );
});

it("gets no latest run of a workflow without runs", async () => {
  const { github } = createClientWithResponses([
    [
      "https://api.github.com/repos/foo/bar/actions/workflows/7/runs?branch=main&event=push&per_page=1",
      { body: { workflow_runs: [] } },
    ],
  ]);

  assert.equal(
    await github.getLatestRun("foo/bar", {
      event: "push",
      headBranch: "main",
      workflowId: 7,
    }),
    undefined,
  );
});

it("lists jobs of a run attempt", async () => {
  const { github } = createClientWithResponses([
    [
      jobsUrl,
      {
        body: {
          jobs: [
            { conclusion: "cancelled", id: 1 },
            { conclusion: null, id: 2 },
          ],
        },
      },
    ],
  ]);

  assert.deepEqual(await github.listJobs("foo/bar", { attempt: 2, id: 42 }), [
    { conclusion: "cancelled", id: 1 },
    { conclusion: null, id: 2 },
  ]);
});

it("lists annotations of a check run", async () => {
  const { github } = createClientWithResponses([
    [annotationsUrl, { body: [{ message: "foo" }, { message: null }] }],
  ]);

  assert.deepEqual(await github.listAnnotations("foo/bar", 1), [
    { message: "foo" },
    { message: null },
  ]);
});

it("re-runs failed jobs of a run", async () => {
  const { fetch, github } = createClientWithResponses([
    [rerunUrl, { body: {}, status: 201 }],
  ]);

  await github.rerunFailedJobs("foo/bar", 42);

  assert.deepEqual(
    fetch.mock.calls.map(({ arguments: [, init] }) => init?.method),
    ["POST"],
  );
});

it("sends a token and an API version", async () => {
  const { fetch, github } = createClientWithResponses([
    [annotationsUrl, { body: [] }],
  ]);

  await github.listAnnotations("foo/bar", 1);

  assert.deepEqual(
    fetch.mock.calls.map(({ arguments: [, init] }) => init),
    [
      {
        headers: {
          accept: "application/vnd.github+json",
          authorization: "Bearer token",
          "x-github-api-version": "2026-03-10",
        },
        method: "GET",
      },
    ],
  );
});

it("retries a request on a server error", async () => {
  const { fetch, github, sleep } = createClientWithResponses([
    [jobsUrl, { body: { message: "Server Error" }, status: 502 }],
    [jobsUrl, { body: { jobs: [{ conclusion: "cancelled", id: 1 }] } }],
  ]);

  assert.deepEqual(await github.listJobs("foo/bar", { attempt: 2, id: 42 }), [
    { conclusion: "cancelled", id: 1 },
  ]);
  assert.equal(fetch.mock.callCount(), 2);
  assert.deepEqual(
    sleep.mock.calls.map((call) => call.arguments),
    [[1000]],
  );
});

it("retries a request on a network error", async () => {
  const { fetch, github } = createClientWithResponses([
    [jobsUrl, new TypeError("fetch failed")],
    [jobsUrl, { body: { jobs: [{ conclusion: "cancelled", id: 1 }] } }],
  ]);

  assert.deepEqual(await github.listJobs("foo/bar", { attempt: 2, id: 42 }), [
    { conclusion: "cancelled", id: 1 },
  ]);
  assert.equal(fetch.mock.callCount(), 2);
});

it("throws an error of the last try on server errors", async () => {
  const { fetch, github, sleep } = createClientWithResponses([
    [jobsUrl, { body: { message: "foo" }, status: 500 }],
    [jobsUrl, { body: { message: "bar" }, status: 503 }],
    [jobsUrl, { body: { message: "baz" }, status: 502 }],
  ]);

  await assert.rejects(github.listJobs("foo/bar", { attempt: 2, id: 42 }), {
    message:
      'GET /repos/foo/bar/actions/runs/42/attempts/2/jobs?per_page=50 failed with status 502: {"message":"baz"}',
  });
  assert.equal(fetch.mock.callCount(), 3);
  assert.deepEqual(
    sleep.mock.calls.map((call) => call.arguments),
    [[1000], [2000]],
  );
});

it("throws an error of the last try on network errors", async () => {
  const { fetch, github } = createClientWithResponses([
    [jobsUrl, new TypeError("foo")],
    [jobsUrl, new TypeError("bar")],
    [jobsUrl, new TypeError("baz")],
  ]);

  await assert.rejects(github.listJobs("foo/bar", { attempt: 2, id: 42 }), {
    message: "baz",
  });
  assert.equal(fetch.mock.callCount(), 3);
});

it("throws an error on a client error without retries", async () => {
  const { fetch, github, sleep } = createClientWithResponses([
    [jobsUrl, { body: { message: "Not Found" }, status: 404 }],
  ]);

  await assert.rejects(github.listJobs("foo/bar", { attempt: 2, id: 42 }), {
    message:
      'GET /repos/foo/bar/actions/runs/42/attempts/2/jobs?per_page=50 failed with status 404: {"message":"Not Found"}',
  });
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(sleep.mock.callCount(), 0);
});

it("throws an error on a failed re-run without retries", async () => {
  const { fetch, github, sleep } = createClientWithResponses([
    [rerunUrl, { body: { message: "Server Error" }, status: 502 }],
    [rerunUrl, { body: {}, status: 201 }],
  ]);

  await assert.rejects(github.rerunFailedJobs("foo/bar", 42), {
    message:
      'POST /repos/foo/bar/actions/runs/42/rerun-failed-jobs failed with status 502: {"message":"Server Error"}',
  });
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(sleep.mock.callCount(), 0);
});

it("throws an error on a network error of a re-run without retries", async () => {
  const { fetch, github } = createClientWithResponses([
    [rerunUrl, new TypeError("foo")],
    [rerunUrl, { body: {}, status: 201 }],
  ]);

  await assert.rejects(github.rerunFailedJobs("foo/bar", 42), {
    message: "foo",
  });
  assert.equal(fetch.mock.callCount(), 1);
});

it("throws an error on an invalid field", async () => {
  const { github } = createClientWithResponses([
    [jobsUrl, { body: { jobs: [{ conclusion: "cancelled", id: "1" }] } }],
  ]);

  await assert.rejects(github.listJobs("foo/bar", { attempt: 2, id: 42 }), {
    message: "Invalid id field in GitHub API response",
    name: "TypeError",
  });
});

it("throws an error on a missing list", async () => {
  const { github } = createClientWithResponses([
    [annotationsUrl, { body: { message: "foo" } }],
  ]);

  await assert.rejects(github.listAnnotations("foo/bar", 1), {
    message: "Invalid annotations in GitHub API response",
    name: "TypeError",
  });
});
