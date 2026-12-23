import assert from "node:assert/strict";
import { before, it } from "node:test";
import { runtime } from "@pulumi/pulumi";

const repositories: string[] = [];
const rulesets = new Map<string, unknown>();
const policies = new Map<string, unknown>();
const assumeRolePolicies = new Map<string, unknown>();

before(async () => {
  await runtime.setMocks(
    {
      call: ({ inputs, token }) => {
        if (token === "aws:index/getCallerIdentity:getCallerIdentity") {
          return { accountId: "123456789012" };
        } else if (token === "aws:index/getRegion:getRegion") {
          return { region: "us-west-2" };
        } else if (token === "aws:iam/getPolicyDocument:getPolicyDocument") {
          return { json: JSON.stringify(inputs) };
        } else if (token === "github:index/getUser:getUser") {
          return { id: "1", login: inputs.username };
        }

        return inputs;
      },
      newResource: ({ inputs, name, type }) => {
        if (type === "github:index/repository:Repository") {
          repositories.push(name);
        } else if (
          type === "github:index/repositoryRuleset:RepositoryRuleset"
        ) {
          rulesets.set(name, inputs);
        } else if (type === "aws:iam/policy:Policy") {
          policies.set(name, JSON.parse(inputs.policy));
        } else if (type === "aws:iam/role:Role") {
          assumeRolePolicies.set(name, JSON.parse(inputs.assumeRolePolicy));
        }

        return {
          id: name,
          state: { ...inputs, arn: `arn:${name}`, repoId: 2 },
        };
      },
    },
    "infrastructure",
    "main",
    true,
  );

  await import("./index.ts");
  await runtime.disconnect();
});

it("requires signed commits on every branch of every repository", () => {
  assert.ok(repositories.length > 0);
  for (const repository of repositories) {
    assert.deepEqual(rulesets.get(`${repository}-commit-sign`), {
      conditions: { refName: { excludes: [], includes: ["~ALL"] } },
      enforcement: "active",
      name: "commit-sign",
      repository,
      rules: { requiredSignatures: true },
      target: "branch",
    });
  }
});

it("allows the CDK role of onerpc to assume only the CDK bootstrap roles", () => {
  assert.deepEqual(policies.get("onerpc-cdk"), {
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
  });
});

it("allows only the release environment of onerpc to assume its CDK role", () => {
  assert.deepEqual(assumeRolePolicies.get("onerpc-cdk"), {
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
            values: ["repo:raviqqe@1/onerpc@2:environment:release"],
            variable: "token.actions.githubusercontent.com:sub",
          },
        ],
        principals: [{ identifiers: ["arn:onerpc-github"], type: "Federated" }],
      },
    ],
  });
});
