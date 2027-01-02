import assert from "node:assert/strict";
import { it, mock } from "node:test";
import type { GithubClient, WorkflowRun } from "./github-client.ts";
import { rerunStarvedRuns } from "./starved-runs.ts";

const now = new Date("2027-01-02T00:00:00Z");
const starvationMessage =
  "The job was not acquired by Runner of type hosted even after multiple attempts";

const createRun = (run: Partial<WorkflowRun> = {}): WorkflowRun => ({
  attempt: 1,
  event: "push",
  headBranch: "main",
  id: 1,
  workflowId: 1,
  workflowPath: ".github/workflows/test.yaml",
  ...run,
});

const createGithubClient = ({
  runs = [createRun()],
  ...github
}: Partial<GithubClient> & { runs?: WorkflowRun[] } = {}): GithubClient => ({
  getLatestRun: async (_repository, { event, headBranch, workflowId }) =>
    runs.find(
      (run) =>
        run.event === event &&
        run.headBranch === headBranch &&
        run.workflowId === workflowId,
    ),
  listAnnotations: async () => [{ message: starvationMessage }],
  listCancelledRuns: async () => runs,
  listJobs: async () => [{ conclusion: "cancelled", id: 1 }],
  listRepositories: async () => [{ archived: false, fullName: "foo/bar" }],
  rerunFailedJobs: async () => {},
  ...github,
});

const rerun = async (
  github: Parameters<typeof createGithubClient>[0] = {},
  lines: string[] = [],
) => {
  await rerunStarvedRuns(createGithubClient(github), {
    log: (line) => {
      lines.push(line);
    },
    now,
  });

  return lines;
};

it("re-runs a run with a job that no hosted runner acquired", async () => {
  const rerunFailedJobs = mock.fn<GithubClient["rerunFailedJobs"]>(
    async () => {},
  );

  assert.deepEqual(await rerun({ rerunFailedJobs }), [
    "Re-ran failed jobs of .github/workflows/test.yaml in foo/bar (run 1, attempt 1)",
  ]);
  assert.deepEqual(
    rerunFailedJobs.mock.calls.map((call) => call.arguments),
    [["foo/bar", 1]],
  );
});

it("lists runs cancelled in the last 24 hours", async () => {
  const listCancelledRuns = mock.fn<GithubClient["listCancelledRuns"]>(
    async () => [createRun()],
  );

  await rerun({ listCancelledRuns });

  assert.deepEqual(
    listCancelledRuns.mock.calls.map((call) => call.arguments),
    [["foo/bar", new Date("2027-01-01T00:00:00Z")]],
  );
});

it("skips archived repositories", async () => {
  const listCancelledRuns = mock.fn<GithubClient["listCancelledRuns"]>(
    async () => [createRun()],
  );

  await rerun({
    listCancelledRuns,
    listRepositories: async () => [
      { archived: true, fullName: "foo/baz" },
      { archived: false, fullName: "foo/bar" },
    ],
  });

  assert.deepEqual(
    listCancelledRuns.mock.calls.map((call) => call.arguments[0]),
    ["foo/bar"],
  );
});

it("skips a run superseded by a newer run", async () => {
  assert.deepEqual(
    await rerun({ getLatestRun: async () => createRun({ id: 2 }) }),
    [],
  );
});

it("skips a run when its latest run is not found", async () => {
  assert.deepEqual(await rerun({ getLatestRun: async () => undefined }), []);
});

it("skips a run superseded by a newer cancelled run without requesting anything for it", async () => {
  const getLatestRun = mock.fn<GithubClient["getLatestRun"]>(async () =>
    createRun({ id: 2 }),
  );
  const listJobs = mock.fn<GithubClient["listJobs"]>(async () => [
    { conclusion: "cancelled", id: 1 },
  ]);

  assert.deepEqual(
    await rerun({
      getLatestRun,
      listJobs,
      runs: [createRun({ id: 2 }), createRun({ id: 1 })],
    }),
    [
      "Re-ran failed jobs of .github/workflows/test.yaml in foo/bar (run 2, attempt 1)",
    ],
  );
  assert.equal(getLatestRun.mock.callCount(), 1);
  assert.equal(listJobs.mock.callCount(), 1);
});

it("checks runs of different workflows, branches, and events separately", async () => {
  const rerunFailedJobs = mock.fn<GithubClient["rerunFailedJobs"]>(
    async () => {},
  );

  await rerun({
    rerunFailedJobs,
    runs: [
      createRun({ id: 4 }),
      createRun({ id: 3, workflowId: 2 }),
      createRun({ headBranch: "foo", id: 2 }),
      createRun({ event: "pull_request", id: 1 }),
    ],
  });

  assert.deepEqual(
    rerunFailedJobs.mock.calls.map((call) => call.arguments[1]),
    [4, 3, 2, 1],
  );
});

it("re-runs a run re-run 49 times", async () => {
  assert.deepEqual(await rerun({ runs: [createRun({ attempt: 50 })] }), [
    "Re-ran failed jobs of .github/workflows/test.yaml in foo/bar (run 1, attempt 50)",
  ]);
});

it("skips a run re-run 50 times without requests", async () => {
  const getLatestRun = mock.fn<GithubClient["getLatestRun"]>(async () =>
    createRun({ attempt: 51 }),
  );

  assert.deepEqual(
    await rerun({ getLatestRun, runs: [createRun({ attempt: 51 })] }),
    [],
  );
  assert.equal(getLatestRun.mock.callCount(), 0);
});

it("lists jobs of the latest attempt of a run", async () => {
  const listJobs = mock.fn<GithubClient["listJobs"]>(async () => [
    { conclusion: "cancelled", id: 1 },
  ]);

  await rerun({ listJobs, runs: [createRun({ attempt: 3, id: 42 })] });

  assert.deepEqual(
    listJobs.mock.calls.map((call) => call.arguments),
    [["foo/bar", createRun({ attempt: 3, id: 42 })]],
  );
});

it("lists annotations of only cancelled jobs", async () => {
  const listAnnotations = mock.fn<GithubClient["listAnnotations"]>(async () => [
    { message: starvationMessage },
  ]);

  await rerun({
    listAnnotations,
    listJobs: async () => [
      { conclusion: "success", id: 1 },
      { conclusion: "cancelled", id: 2 },
      { conclusion: "failure", id: 3 },
      { conclusion: null, id: 4 },
      { conclusion: "cancelled", id: 5 },
    ],
  });

  assert.deepEqual(
    listAnnotations.mock.calls.map((call) => call.arguments),
    [
      ["foo/bar", 2],
      ["foo/bar", 5],
    ],
  );
});

it("re-runs a run with annotations without messages", async () => {
  assert.deepEqual(
    await rerun({
      listAnnotations: async () => [
        { message: null },
        { message: starvationMessage },
      ],
    }),
    [
      "Re-ran failed jobs of .github/workflows/test.yaml in foo/bar (run 1, attempt 1)",
    ],
  );
});

it("skips a run cancelled for other reasons", async () => {
  assert.deepEqual(
    await rerun({
      listAnnotations: async () => [{ message: "The operation was canceled." }],
    }),
    [],
  );
});

for (const [reason, message] of [
  ["manually", "The run was canceled by @foo."],
  [
    "for a higher priority waiting request",
    "Canceling since a higher priority waiting request for test-refs/heads/main exists",
  ],
] as const) {
  it(`skips a run cancelled ${reason}`, async () => {
    assert.deepEqual(
      await rerun({
        listAnnotations: async (_repository, jobId) => [
          { message: jobId === 1 ? starvationMessage : message },
        ],
        listJobs: async () => [
          { conclusion: "cancelled", id: 1 },
          { conclusion: "cancelled", id: 2 },
        ],
      }),
      [],
    );
  });
}

it("warns about a failed re-run and continues with other runs", async () => {
  assert.deepEqual(
    await rerun({
      rerunFailedJobs: async (_repository, runId) => {
        if (runId === 2) {
          throw new Error("foo");
        }
      },
      runs: [createRun({ id: 2 }), createRun({ id: 1, workflowId: 2 })],
    }),
    [
      "::warning::Failed to re-run failed jobs of .github/workflows/test.yaml in foo/bar (run 2, attempt 1): Error: foo",
      "Re-ran failed jobs of .github/workflows/test.yaml in foo/bar (run 1, attempt 1)",
    ],
  );
});

it("escapes messages of workflow commands", async () => {
  assert.deepEqual(
    await rerun({
      rerunFailedJobs: async () => {
        throw new Error("foo\r\n100%");
      },
    }),
    [
      "::warning::Failed to re-run failed jobs of .github/workflows/test.yaml in foo/bar (run 1, attempt 1): Error: foo%0D%0A100%25",
    ],
  );
});

it("reports an error in a repository and continues with other repositories", async () => {
  const lines: string[] = [];

  await assert.rejects(
    rerun(
      {
        listCancelledRuns: async (repository) => {
          if (repository === "foo/bar") {
            throw new Error("foo");
          }

          return [createRun()];
        },
        listRepositories: async () => [
          { archived: false, fullName: "foo/bar" },
          { archived: false, fullName: "foo/baz" },
        ],
      },
      lines,
    ),
    { message: "Failed to check workflow runs in foo/bar" },
  );
  assert.deepEqual(lines, [
    "::error::Failed to check workflow runs in foo/bar: Error: foo",
    "Re-ran failed jobs of .github/workflows/test.yaml in foo/baz (run 1, attempt 1)",
  ]);
});

it("fails when listing repositories fails", async () => {
  await assert.rejects(
    rerun({
      listRepositories: async () => {
        throw new Error("foo");
      },
    }),
    { message: "foo" },
  );
});
