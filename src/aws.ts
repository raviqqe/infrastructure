import { getCallerIdentityOutput, getRegionOutput, iam } from "@pulumi/aws";
import {
  ActionsEnvironmentSecret,
  getUserOutput,
  type Repository,
  type RepositoryEnvironment,
} from "@pulumi/github";
import {
  ComponentResource,
  type ComponentResourceOptions,
  interpolate,
} from "@pulumi/pulumi";

export class AwsAccount extends ComponentResource {
  constructor(
    name: string,
    {
      importAccountId,
      releaseEnvironment,
      repository,
    }: {
      importAccountId?: string;
      releaseEnvironment: RepositoryEnvironment;
      repository: Repository;
    },
    options?: ComponentResourceOptions,
  ) {
    super("infrastructure:aws:Account", name, {}, options);

    const accountId = getCallerIdentityOutput({}, { parent: this }).accountId;
    const owner = getUserOutput({ username: "raviqqe" }, { parent: this });
    const region = getRegionOutput({}, { parent: this }).region;

    new iam.OpenIdConnectProvider(
      `${name}-pulumi`,
      {
        clientIdLists: ["aws:raviqqe-org"],
        url: "https://api.pulumi.com/oidc",
      },
      {
        import:
          importAccountId &&
          `arn:aws:iam::${importAccountId}:oidc-provider/api.pulumi.com/oidc`,
        parent: this,
        protect: true,
      },
    );

    const githubOidcProvider = new iam.OpenIdConnectProvider(
      `${name}-github`,
      {
        clientIdLists: ["sts.amazonaws.com"],
        thumbprintLists: ["1b511abead59c6ce207077c0bf0e0043b1382612"],
        url: "https://token.actions.githubusercontent.com",
      },
      {
        import:
          importAccountId &&
          `arn:aws:iam::${importAccountId}:oidc-provider/token.actions.githubusercontent.com`,
        parent: this,
        protect: true,
      },
    );

    const policy = new iam.Policy(
      `${name}-cdk`,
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
                    interpolate`arn:aws:iam::${accountId}:role/cdk-hnb659fds-${name}-role-${accountId}-${region}`,
                ),
              },
            ],
          },
          { parent: this },
        ).json,
      },
      {
        import: importAccountId && `arn:aws:iam::${importAccountId}:policy/cdk`,
        parent: this,
      },
    );

    const role = new iam.Role(
      `${name}-cdk`,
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
                      interpolate`repo:${owner.login}@${owner.id}/${repository.name}@${repository.repoId}:environment:${releaseEnvironment.environment}`,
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
          { parent: this },
        ).json,
        name: "cdk",
      },
      { import: importAccountId && "cdk", parent: this },
    );

    new iam.RolePolicyAttachment(
      `${name}-cdk`,
      { policyArn: policy.arn, role: role.name },
      {
        import:
          importAccountId && `cdk/arn:aws:iam::${importAccountId}:policy/cdk`,
        parent: this,
      },
    );

    new ActionsEnvironmentSecret(
      `${name}-aws-account-id`,
      {
        environment: releaseEnvironment.environment,
        repository: repository.name,
        secretName: "aws_account_id",
        value: accountId,
      },
      { parent: this },
    );

    new ActionsEnvironmentSecret(
      `${name}-aws-role`,
      {
        environment: releaseEnvironment.environment,
        repository: repository.name,
        secretName: "aws_role",
        value: role.arn,
      },
      { parent: this },
    );

    this.registerOutputs();
  }
}
