import assert from "node:assert/strict";
import { before, it } from "node:test";
import { Provider } from "@pulumi/aws";
import { runtime } from "@pulumi/pulumi";
import { AwsAccount } from "./aws.ts";

const resources: runtime.MockResourceArgs[] = [];
const calls: runtime.MockCallArgs[] = [];

before(async () => {
  await runtime.setMocks(
    {
      call: (call) => {
        calls.push(call);

        if (call.token === "aws:index/getCallerIdentity:getCallerIdentity") {
          return { accountId: "123456789012" };
        } else if (call.token === "aws:index/getRegion:getRegion") {
          return { region: "us-west-2" };
        } else if (
          call.token === "aws:iam/getPolicyDocument:getPolicyDocument"
        ) {
          return { json: JSON.stringify(call.inputs) };
        } else if (call.token === "github:index/getRepository:getRepository") {
          return { name: call.inputs.name, repoId: 2 };
        } else if (call.token === "github:index/getUser:getUser") {
          return { id: "1", login: call.inputs.username };
        }

        return call.inputs;
      },
      newResource: (resource) => {
        resources.push(resource);

        return {
          id: resource.name,
          state: { ...resource.inputs, arn: `arn:${resource.name}` },
        };
      },
    },
    "infrastructure",
    "main",
    true,
  );

  const provider = new Provider("foo", { region: "us-west-2" });

  new AwsAccount("foo", {}, { provider });
  await runtime.disconnect();
});

it("allows the CDK role to assume only the CDK bootstrap roles", () => {
  assert.deepEqual(
    JSON.parse(
      resources.find(({ type }) => type === "aws:iam/policy:Policy")?.inputs
        .policy,
    ),
    {
      statements: [
        {
          actions: ["sts:AssumeRole"],
          resources: [
            "arn:aws:iam::123456789012:role/cdk-hnb659fds-deploy-role-123456789012-us-west-2",
            "arn:aws:iam::123456789012:role/cdk-hnb659fds-file-publishing-role-123456789012-us-west-2",
            "arn:aws:iam::123456789012:role/cdk-hnb659fds-image-publishing-role-123456789012-us-west-2",
            "arn:aws:iam::123456789012:role/cdk-hnb659fds-lookup-role-123456789012-us-west-2",
          ],
        },
      ],
    },
  );
});

it("looks up the repository named after the component", () => {
  assert.deepEqual(
    calls.find(
      ({ token }) => token === "github:index/getRepository:getRepository",
    )?.inputs,
    { name: "foo" },
  );
});

it("allows only the release environment of the repository to assume the CDK role", () => {
  assert.deepEqual(
    JSON.parse(
      resources.find(({ type }) => type === "aws:iam/role:Role")?.inputs
        .assumeRolePolicy,
    ),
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
              values: ["repo:raviqqe@1/foo@2:environment:release"],
              variable: "token.actions.githubusercontent.com:sub",
            },
          ],
          principals: [{ identifiers: ["arn:foo-github"], type: "Federated" }],
        },
      ],
    },
  );
});

it("stores secrets in the release environment", () => {
  assert.deepEqual(
    resources
      .filter(
        ({ type }) =>
          type ===
          "github:index/actionsEnvironmentSecret:ActionsEnvironmentSecret",
      )
      .map(({ inputs, name }) => [name, inputs.environment]),
    [
      ["foo-aws-account-id", "release"],
      ["foo-aws-role", "release"],
    ],
  );
});

it("uses the given provider for all AWS resources and invocations", () => {
  const providers = [
    ...resources.filter(({ type }) => type.startsWith("aws:")),
    ...calls.filter(({ token }) => token.startsWith("aws:")),
  ].map(({ provider }) => provider);

  assert.ok(providers.length > 0);
  assert.deepEqual(
    new Set(providers),
    new Set([
      "urn:pulumi:main::infrastructure::pulumi:providers:aws::foo::foo",
    ]),
  );
});
