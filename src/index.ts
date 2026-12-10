import {
  Repository,
  type RepositoryArgs,
  RepositoryVulnerabilityAlerts,
} from "@pulumi/github";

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
  squashMergeCommitMessage: "PR_BODY",
  squashMergeCommitTitle: "PR_TITLE",
  visibility: "public",
};

const oxlintConfigRepository = new Repository("oxlint-config", {
  ...repositoryArgs,
  description: "Oxlint configuration",
  name: "oxlint-config",
  securityAndAnalysis: {
    secretScanning: { status: "enabled" },
    secretScanningPushProtection: { status: "enabled" },
  },
});

new RepositoryVulnerabilityAlerts("oxlint-config", {
  repository: oxlintConfigRepository.name,
});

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
