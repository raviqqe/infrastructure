import { Repository, RepositoryVulnerabilityAlerts } from "@pulumi/github";

new RepositoryVulnerabilityAlerts("oxlint-config", {
  repository: new Repository("oxlint-config", {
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
  }).name,
});
