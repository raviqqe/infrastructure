import { local } from "@pulumi/command";
import {
  Repository,
  type RepositoryArgs,
  RepositoryRuleset,
  RepositoryVulnerabilityAlerts,
} from "@pulumi/github";
import { interpolate } from "@pulumi/pulumi";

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

for (const args of [
  {
    description: "Oxlint configuration",
    name: "oxlint-config",
  },
  {
    description: "pick + cat = piccat",
    homepageUrl: "https://raviqqe.com/piccat/piccat",
    name: "piccat",
  },
  {
    description: "Today I learned",
    name: "til",
  },
]) {
  const repository = new Repository(args.name, { ...repositoryArgs, ...args });

  new RepositoryRuleset(`${args.name}-signed-commits`, {
    conditions: { refName: { excludes: [], includes: ["~ALL"] } },
    enforcement: "active",
    name: "signed-commits",
    repository: repository.name,
    rules: { requiredSignatures: true },
    target: "branch",
  });

  new RepositoryVulnerabilityAlerts(
    args.name,
    { repository: repository.name },
    { deleteBeforeReplace: true },
  );

  new local.Command(
    `${args.name}-immutable-releases`,
    immutableReleasesArgs(repository),
  );
}
