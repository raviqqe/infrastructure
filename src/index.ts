import { getCallerIdentity, iam, Provider } from "@pulumi/aws";
import { local } from "@pulumi/command";
import {
  ActionsEnvironmentSecret,
  getUser,
  Repository,
  type RepositoryArgs,
  RepositoryPages,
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

const owner = await getUser({ username: "raviqqe" });

for (const { aws, import: importId, pages, ...args } of [
  {
    aws: { region: "us-west-2" },
    description: "The router-less serverless RPC framework for TypeScript",
    homepageUrl: "https://raviqqe.github.io/onerpc",
    import: "onerpc",
    name: "onerpc",
    pages: { buildType: "workflow" },
    topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
  },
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
  const repository = new Repository(
    args.name,
    { ...repositoryArgs, ...args },
    { import: importId },
  );

  new RepositoryRuleset(`${args.name}-commit-sign`, {
    conditions: { refName: { excludes: [], includes: ["~ALL"] } },
    enforcement: "active",
    name: "commit-sign",
    repository: repository.name,
    rules: { requiredSignatures: true },
    target: "branch",
  });

  new RepositoryVulnerabilityAlerts(
    args.name,
    { repository: repository.name },
    { deleteBeforeReplace: true, import: importId },
  );

  new local.Command(
    `${args.name}-immutable-releases`,
    immutableReleasesArgs(repository),
  );

  if (pages) {
    new RepositoryPages(
      args.name,
      { ...pages, repository: repository.name },
      { deleteBeforeReplace: true, import: importId },
    );
  }

  if (aws) {
    const provider = new Provider(args.name, aws);
    const { accountId } = await getCallerIdentity({}, { provider });

    new iam.OpenIdConnectProvider(
      `${args.name}-pulumi`,
      {
        clientIdLists: ["aws:raviqqe-org"],
        url: "https://api.pulumi.com/oidc",
      },
      {
        import: `arn:aws:iam::${accountId}:oidc-provider/api.pulumi.com/oidc`,
        protect: true,
        provider,
      },
    );

    const githubOidcProvider = new iam.OpenIdConnectProvider(
      `${args.name}-github`,
      {
        clientIdLists: ["sts.amazonaws.com"],
        thumbprintLists: ["1b511abead59c6ce207077c0bf0e0043b1382612"],
        url: "https://token.actions.githubusercontent.com",
      },
      {
        import: `arn:aws:iam::${accountId}:oidc-provider/token.actions.githubusercontent.com`,
        provider,
      },
    );

    const policy = new iam.Policy(
      `${args.name}-cdk`,
      {
        name: "cdk",
        policy: iam.getPolicyDocumentOutput(
          {
            statements: [
              {
                actions: ["sts:AssumeRole"],
                resources: [
                  "deploy",
                  "file-publishing",
                  "image-publishing",
                  "lookup",
                ].map(
                  (name) =>
                    `arn:aws:iam::${accountId}:role/cdk-hnb659fds-${name}-role-${accountId}-${aws.region}`,
                ),
              },
            ],
          },
          { provider },
        ).json,
      },
      { import: `arn:aws:iam::${accountId}:policy/cdk`, provider },
    );

    const role = new iam.Role(
      `${args.name}-cdk`,
      {
        assumeRolePolicy: iam.getPolicyDocumentOutput(
          {
            statements: [
              {
                actions: ["sts:AssumeRoleWithWebIdentity"],
                conditions: [
                  {
                    test: "StringEquals",
                    values: ["sts.amazonaws.com"],
                    variable: "token.actions.githubusercontent.com:aud",
                  },
                  {
                    test: "StringEquals",
                    values: [
                      interpolate`repo:${owner.login}@${owner.id}/${repository.name}@${repository.repoId}:environment:release`,
                    ],
                    variable: "token.actions.githubusercontent.com:sub",
                  },
                ],
                principals: [
                  { identifiers: [githubOidcProvider.arn], type: "Federated" },
                ],
              },
            ],
          },
          { provider },
        ).json,
        name: "cdk",
      },
      { import: "cdk", provider },
    );

    new iam.RolePolicyAttachment(
      `${args.name}-cdk`,
      { policyArn: policy.arn, role: role.name },
      { import: `cdk/arn:aws:iam::${accountId}:policy/cdk`, provider },
    );

    new ActionsEnvironmentSecret(`${args.name}-aws-account-id`, {
      environment: "release",
      repository: repository.name,
      secretName: "aws_account_id",
      value: accountId,
    });

    new ActionsEnvironmentSecret(`${args.name}-aws-role`, {
      environment: "release",
      repository: repository.name,
      secretName: "aws_role",
      value: role.arn,
    });
  }
}
