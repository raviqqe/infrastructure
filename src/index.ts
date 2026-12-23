import { getCallerIdentity, iam, Provider } from "@pulumi/aws";
import { ActionsEnvironmentSecret, getUser } from "@pulumi/github";
import { interpolate } from "@pulumi/pulumi";
import { GithubRepository } from "./github.ts";

const onerpc = new GithubRepository("onerpc", {
  description: "The router-less serverless RPC framework for TypeScript",
  homepageUrl: "https://raviqqe.github.io/onerpc",
  importId: "onerpc",
  pages: { buildType: "workflow" },
  topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
});

new GithubRepository("oxlint-config", { description: "Oxlint configuration" });

new GithubRepository("piccat", {
  description: "pick + cat = piccat",
  homepageUrl: "https://raviqqe.com/piccat/piccat",
});

new GithubRepository("til", { description: "Today I learned" });

const region = "us-west-2";
const provider = new Provider("onerpc", { region });
const { accountId } = await getCallerIdentity({}, { provider });
const owner = await getUser({ username: "raviqqe" });

new iam.OpenIdConnectProvider(
  "onerpc-pulumi",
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
  "onerpc-github",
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
  "onerpc-cdk",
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
                `arn:aws:iam::${accountId}:role/cdk-hnb659fds-${name}-role-${accountId}-${region}`,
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
  "onerpc-cdk",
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
                  interpolate`repo:${owner.login}@${owner.id}/${onerpc.repository.name}@${onerpc.repository.repoId}:environment:release`,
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
  "onerpc-cdk",
  { policyArn: policy.arn, role: role.name },
  { import: `cdk/arn:aws:iam::${accountId}:policy/cdk`, provider },
);

new ActionsEnvironmentSecret("onerpc-aws-account-id", {
  environment: "release",
  repository: onerpc.repository.name,
  secretName: "aws_account_id",
  value: accountId,
});

new ActionsEnvironmentSecret("onerpc-aws-role", {
  environment: "release",
  repository: onerpc.repository.name,
  secretName: "aws_role",
  value: role.arn,
});
