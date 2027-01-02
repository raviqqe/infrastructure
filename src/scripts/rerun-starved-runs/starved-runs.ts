import type { GithubClient, WorkflowRun } from "./github-client.ts";

const maximumRunAge = 24 * 60 * 60 * 1000;
const rerunLimit = 50;
const starvationMessage =
  "The job was not acquired by Runner of type hosted even after multiple attempts";
const cancellationPrefixes = [
  "The run was canceled by @",
  "Canceling since a higher priority waiting request",
];

interface Options {
  log: (line: string) => void;
  now: Date;
}

const command = (name: "error" | "warning", message: string) =>
  `::${name}::${message.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")}`;

const isSameGroup = (run: WorkflowRun, other: WorkflowRun) =>
  run.workflowId === other.workflowId &&
  run.headBranch === other.headBranch &&
  run.event === other.event;

const isStarved = async (
  github: GithubClient,
  repository: string,
  run: WorkflowRun,
) => {
  const messages = (
    await Array.fromAsync(
      (
        await github.listJobs(repository, run)
      ).filter(({ conclusion }) => conclusion === "cancelled"),
      ({ id }) => github.listAnnotations(repository, id),
    )
  )
    .flat()
    .map(({ message }) => message);

  return (
    messages.includes(starvationMessage) &&
    !messages.some((message) =>
      cancellationPrefixes.some((prefix) => message?.startsWith(prefix)),
    )
  );
};

const rerun = async (
  github: GithubClient,
  repository: string,
  run: WorkflowRun,
  log: Options["log"],
) => {
  const description = `${run.workflowPath} in ${repository} (run ${run.id}, attempt ${run.attempt})`;

  try {
    await github.rerunFailedJobs(repository, run.id);
    log(`Re-ran failed jobs of ${description}`);
  } catch (error) {
    log(
      command(
        "warning",
        `Failed to re-run failed jobs of ${description}: ${String(error)}`,
      ),
    );
  }
};

const rerunStarvedRunsOfRepository = async (
  github: GithubClient,
  repository: string,
  { log, now }: Options,
) => {
  const runs = await github.listCancelledRuns(
    repository,
    new Date(now.getTime() - maximumRunAge),
  );

  for (const run of runs) {
    if (
      run.attempt - 1 < rerunLimit &&
      !runs.some((other) => isSameGroup(run, other) && other.id > run.id) &&
      (await github.getLatestRun(repository, run))?.id === run.id &&
      (await isStarved(github, repository, run))
    ) {
      await rerun(github, repository, run, log);
    }
  }
};

export const rerunStarvedRuns = async (
  github: GithubClient,
  options: Options,
): Promise<void> => {
  const failedRepositories = (
    await Array.fromAsync(
      (await github.listRepositories()).filter(({ archived }) => !archived),
      async ({ fullName }) => {
        try {
          await rerunStarvedRunsOfRepository(github, fullName, options);
          return [];
        } catch (error) {
          options.log(
            command(
              "error",
              `Failed to check workflow runs in ${fullName}: ${String(error)}`,
            ),
          );
          return [fullName];
        }
      },
    )
  ).flat();

  if (failedRepositories.length > 0) {
    throw new Error(
      `Failed to check workflow runs in ${failedRepositories.join(", ")}`,
    );
  }
};
