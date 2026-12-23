import { local } from "@pulumi/command";
import {
  ActionsRepositoryPermissions,
  Repository,
  type RepositoryArgs,
  RepositoryDependabotSecurityUpdates,
  RepositoryEnvironment,
  RepositoryEnvironmentDeploymentPolicy,
  RepositoryPages,
  type RepositoryPagesArgs,
  RepositoryRuleset,
  RepositoryVulnerabilityAlerts,
  WorkflowRepositoryPermissions,
} from "@pulumi/github";
import {
  ComponentResource,
  type ComponentResourceOptions,
  interpolate,
} from "@pulumi/pulumi";

const repositoryArgs: RepositoryArgs = {
  allowAutoMerge: true,
  allowMergeCommit: false,
  allowRebaseMerge: false,
  allowSquashMerge: true,
  allowUpdateBranch: true,
  deleteBranchOnMerge: true,
  hasDiscussions: true,
  hasIssues: true,
  hasProjects: true,
  hasWiki: true,
  squashMergeCommitMessage: "PR_BODY",
  squashMergeCommitTitle: "PR_TITLE",
  visibility: "public",
  webCommitSignoffRequired: true,
};

const apiCommand = (
  repository: Repository,
  method: string,
  path: string,
  body?: object,
) =>
  interpolate`curl --fail-with-body --silent --show-error --request ${method} --header "Authorization: Bearer $GH_TOKEN" ${body ? `--data '${JSON.stringify(body)}' ` : ""}https://api.github.com/repos/${repository.fullName}/${path}`;

const toggleArgs = (
  repository: Repository,
  path: string,
): local.CommandArgs => {
  const command = (method: string) => apiCommand(repository, method, path);

  return { create: command("PUT"), delete: command("DELETE") };
};

const codeScanningArgs = (repository: Repository): local.CommandArgs => {
  const command = (state: string) =>
    apiCommand(repository, "PATCH", "code-scanning/default-setup", { state });

  return { create: command("configured"), delete: command("not-configured") };
};

export class GithubRepository extends ComponentResource {
  readonly repository: Repository;
  readonly #name: string;

  constructor(
    name: string,
    {
      pages,
      ...args
    }: Omit<RepositoryArgs, "name" | "pages"> & {
      pages?: Omit<RepositoryPagesArgs, "repository">;
    },
    options?: ComponentResourceOptions,
  ) {
    super("infrastructure:github:Repository", name, args, options);

    this.#name = name;
    this.repository = new Repository(
      name,
      {
        ...repositoryArgs,
        securityAndAnalysis:
          args.visibility === "private"
            ? undefined
            : {
                secretScanning: { status: "enabled" },
                secretScanningPushProtection: { status: "enabled" },
              },
        ...args,
        name,
      },
      { parent: this, protect: true },
    );

    new RepositoryRuleset(
      `${name}-commit-sign`,
      {
        conditions: { refName: { excludes: [], includes: ["~ALL"] } },
        enforcement: "active",
        name: "commit-sign",
        repository: this.repository.name,
        rules: { requiredSignatures: true },
        target: "branch",
      },
      { parent: this },
    );

    new RepositoryRuleset(
      `${name}-default`,
      {
        conditions: {
          refName: { excludes: [], includes: ["~DEFAULT_BRANCH"] },
        },
        enforcement: "active",
        name: "default",
        repository: this.repository.name,
        rules: {
          deletion: true,
          nonFastForward: true,
          requiredCodeScanning:
            args.visibility === "private"
              ? undefined
              : {
                  requiredCodeScanningTools: [
                    {
                      alertsThreshold: "errors",
                      securityAlertsThreshold: "high_or_higher",
                      tool: "CodeQL",
                    },
                  ],
                },
        },
        target: "branch",
      },
      { parent: this },
    );

    const vulnerabilityAlerts = new RepositoryVulnerabilityAlerts(
      name,
      { repository: this.repository.name },
      { deleteBeforeReplace: true, parent: this },
    );

    new RepositoryDependabotSecurityUpdates(
      name,
      { enabled: true, repository: this.repository.name },
      {
        deleteBeforeReplace: true,
        dependsOn: vulnerabilityAlerts,
        parent: this,
      },
    );

    new ActionsRepositoryPermissions(
      name,
      {
        allowedActions: "all",
        repository: this.repository.name,
        shaPinningRequired: true,
      },
      { parent: this },
    );

    new WorkflowRepositoryPermissions(
      name,
      {
        canApprovePullRequestReviews: false,
        defaultWorkflowPermissions: "read",
        repository: this.repository.name,
      },
      { parent: this },
    );

    new local.Command(
      `${name}-immutable-releases`,
      toggleArgs(this.repository, "immutable-releases"),
      { parent: this },
    );

    if (args.visibility !== "private") {
      new local.Command(
        `${name}-private-vulnerability-reporting`,
        toggleArgs(this.repository, "private-vulnerability-reporting"),
        { parent: this },
      );

      new local.Command(
        `${name}-code-scanning`,
        codeScanningArgs(this.repository),
        { parent: this },
      );
    }

    if (pages) {
      new RepositoryPages(
        name,
        { ...pages, repository: this.repository.name },
        { deleteBeforeReplace: true, parent: this },
      );
    }

    this.registerOutputs();
  }

  createReleaseEnvironment(): RepositoryEnvironment {
    const environment = new RepositoryEnvironment(
      `${this.#name}-release`,
      {
        deploymentBranchPolicy: {
          customBranchPolicies: true,
          protectedBranches: false,
        },
        environment: "release",
        repository: this.repository.name,
      },
      { parent: this },
    );

    new RepositoryEnvironmentDeploymentPolicy(
      `${this.#name}-release-main`,
      {
        branchPattern: "main",
        environment: environment.environment,
        repository: this.repository.name,
      },
      { parent: this },
    );

    return environment;
  }
}
