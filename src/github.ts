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

export const releaseEnvironmentName = "release";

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
  securityAndAnalysis: {
    secretScanning: { status: "enabled" },
    secretScanningPushProtection: { status: "enabled" },
  },
  squashMergeCommitMessage: "PR_BODY",
  squashMergeCommitTitle: "PR_TITLE",
  visibility: "public",
  webCommitSignoffRequired: true,
};

const immutableReleasesArgs = (repository: Repository): local.CommandArgs => {
  const command = (method: string) =>
    interpolate`curl --fail-with-body --silent --show-error --request ${method} --header "Authorization: Bearer $GH_TOKEN" https://api.github.com/repos/${repository.fullName}/immutable-releases`;

  return { create: command("PUT"), delete: command("DELETE") };
};

export class GithubRepository extends ComponentResource {
  readonly releaseEnvironment: RepositoryEnvironment;

  constructor(
    name: string,
    {
      import: importId,
      pages,
      releasePolicyImport,
      ...args
    }: Omit<RepositoryArgs, "name" | "pages"> & {
      import?: string;
      pages?: Omit<RepositoryPagesArgs, "repository">;
      releasePolicyImport?: string;
    },
    options?: ComponentResourceOptions,
  ) {
    super("infrastructure:github:Repository", name, args, options);

    const repository = new Repository(
      name,
      { ...repositoryArgs, ...args, name },
      { import: importId, parent: this },
    );

    new RepositoryRuleset(
      `${name}-commit-sign`,
      {
        conditions: { refName: { excludes: [], includes: ["~ALL"] } },
        enforcement: "active",
        name: "commit-sign",
        repository: repository.name,
        rules: { requiredSignatures: true },
        target: "branch",
      },
      { parent: this },
    );

    const vulnerabilityAlerts = new RepositoryVulnerabilityAlerts(
      name,
      { repository: repository.name },
      { deleteBeforeReplace: true, import: importId, parent: this },
    );

    new RepositoryDependabotSecurityUpdates(
      name,
      { enabled: true, repository: repository.name },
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
        repository: repository.name,
        shaPinningRequired: true,
      },
      { parent: this },
    );

    new WorkflowRepositoryPermissions(
      name,
      {
        canApprovePullRequestReviews: false,
        defaultWorkflowPermissions: "read",
        repository: repository.name,
      },
      { parent: this },
    );

    new local.Command(
      `${name}-immutable-releases`,
      immutableReleasesArgs(repository),
      { parent: this },
    );

    this.releaseEnvironment = new RepositoryEnvironment(
      `${name}-release`,
      {
        deploymentBranchPolicy: {
          customBranchPolicies: true,
          protectedBranches: false,
        },
        environment: releaseEnvironmentName,
        repository: repository.name,
      },
      { parent: this },
    );

    new RepositoryEnvironmentDeploymentPolicy(
      `${name}-release-main`,
      {
        branchPattern: "main",
        environment: this.releaseEnvironment.environment,
        repository: repository.name,
      },
      { import: releasePolicyImport, parent: this },
    );

    if (pages) {
      new RepositoryPages(
        name,
        { ...pages, repository: repository.name },
        { deleteBeforeReplace: true, import: importId, parent: this },
      );
    }

    this.registerOutputs();
  }
}
