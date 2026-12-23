import { local } from "@pulumi/command";
import {
  Repository,
  type RepositoryArgs,
  RepositoryPages,
  type RepositoryPagesArgs,
  RepositoryRuleset,
  RepositoryVulnerabilityAlerts,
} from "@pulumi/github";
import {
  ComponentResource,
  type ComponentResourceOptions,
  interpolate,
  rootStackResource,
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
  readonly repository: Repository;

  constructor(
    name: string,
    {
      import: importId,
      pages,
      ...args
    }: Omit<RepositoryArgs, "name" | "pages"> & {
      import?: string;
      pages?: Omit<RepositoryPagesArgs, "repository">;
    },
    options?: ComponentResourceOptions,
  ) {
    super("infrastructure:github:Repository", name, args, options);

    const childOptions = {
      aliases: [{ parent: rootStackResource }],
      parent: this,
    };

    this.repository = new Repository(
      name,
      { ...repositoryArgs, ...args, name },
      { ...childOptions, import: importId },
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
      childOptions,
    );

    new RepositoryVulnerabilityAlerts(
      name,
      { repository: this.repository.name },
      { ...childOptions, deleteBeforeReplace: true, import: importId },
    );

    new local.Command(
      `${name}-immutable-releases`,
      immutableReleasesArgs(this.repository),
      childOptions,
    );

    if (pages) {
      new RepositoryPages(
        name,
        { ...pages, repository: this.repository.name },
        { ...childOptions, deleteBeforeReplace: true, import: importId },
      );
    }

    this.registerOutputs();
  }
}
