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

const oxlintConfigRepository = new Repository("oxlint-config", {
  ...repositoryArgs,
  description: "Oxlint configuration",
  name: "oxlint-config",
});

new RepositoryVulnerabilityAlerts("oxlint-config", {
  repository: oxlintConfigRepository.name,
});

new local.Command(
  "oxlint-config-immutable-releases",
  immutableReleasesArgs(oxlintConfigRepository),
);

const pickatRepository = new Repository("pickat", {
  ...repositoryArgs,
  name: "pickat",
});

new RepositoryVulnerabilityAlerts("pickat", {
  repository: pickatRepository.name,
});

new local.Command(
  "pickat-immutable-releases",
  immutableReleasesArgs(pickatRepository),
);

const tilRepository = new Repository(
  "til",
  { ...repositoryArgs, description: "Today I learned", name: "til" },
  { import: "til" },
);

new RepositoryVulnerabilityAlerts(
  "til",
  { repository: tilRepository.name },
  { import: "til" },
);

new local.Command(
  "til-immutable-releases",
  immutableReleasesArgs(tilRepository),
);
