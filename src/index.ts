import { Repository, RepositoryVulnerabilityAlerts } from "@pulumi/github";

const oxlintConfigRepository = new Repository("oxlint-config", {
  allowAutoMerge: true,
  allowMergeCommit: false,
  allowRebaseMerge: false,
  allowSquashMerge: true,
  allowUpdateBranch: true,
  deleteBranchOnMerge: true,
  description: "Oxlint configuration",
  hasIssues: true,
  hasProjects: true,
  hasWiki: true,
  name: "oxlint-config",
  securityAndAnalysis: {
    secretScanning: { status: "enabled" },
    secretScanningPushProtection: { status: "enabled" },
  },
  squashMergeCommitMessage: "PR_BODY",
  squashMergeCommitTitle: "PR_TITLE",
  visibility: "public",
});

new RepositoryVulnerabilityAlerts("oxlint-config", {
  repository: oxlintConfigRepository.name,
});

const tilRepository = new Repository(
  "til",
  {
    allowAutoMerge: true,
    allowMergeCommit: false,
    allowRebaseMerge: false,
    allowSquashMerge: true,
    allowUpdateBranch: true,
    deleteBranchOnMerge: true,
    description: "Today I learned",
    hasIssues: true,
    hasProjects: true,
    hasWiki: true,
    name: "til",
    squashMergeCommitMessage: "PR_BODY",
    squashMergeCommitTitle: "PR_TITLE",
    visibility: "public",
  },
  { import: "til" },
);

new RepositoryVulnerabilityAlerts(
  "til",
  { repository: tilRepository.name },
  { import: "til" },
);
