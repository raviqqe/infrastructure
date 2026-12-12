import { local } from "@pulumi/command";
import {
  Repository,
  type RepositoryArgs,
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

for (const [name, repository] of Object.entries({
  "oxlint-config": new Repository("oxlint-config", {
    ...repositoryArgs,
    description: "Oxlint configuration",
    name: "oxlint-config",
  }),
  pickat: new Repository("pickat", { ...repositoryArgs, name: "pickat" }),
  til: new Repository("til", {
    ...repositoryArgs,
    description: "Today I learned",
    name: "til",
  }),
})) {
  new RepositoryVulnerabilityAlerts(name, { repository: repository.name });

  new local.Command(
    `${name}-immutable-releases`,
    immutableReleasesArgs(repository),
  );
}
