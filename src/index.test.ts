import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { it } from "node:test";
import { runtime } from "@pulumi/pulumi";

const renderStack = async (stack: string) => {
  const resources: runtime.MockResourceArgs[] = [];

  await runtime.setMocks(
    {
      call: ({ inputs }) => inputs,
      newResource: (resource) => {
        resources.push(resource);

        return { id: resource.name, state: resource.inputs };
      },
    },
    "infrastructure",
    stack,
    true,
  );

  await import(`./index.ts?${randomUUID()}`);
  await runtime.disconnect();

  return resources;
};

it("requires signed commits on every branch of every repository", async () => {
  const resources = await renderStack("main");
  const repositories = resources
    .filter(({ type }) => type === "github:index/repository:Repository")
    .map(({ name }) => name);
  const rulesets = new Map(
    resources
      .filter(
        ({ type }) =>
          type === "github:index/repositoryRuleset:RepositoryRuleset",
      )
      .map(({ inputs, name }) => [name, inputs]),
  );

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

it("creates no AWS resources in the main stack", async () => {
  assert.deepEqual(
    (await renderStack("main")).filter(({ type }) =>
      type.split(":").includes("aws"),
    ),
    [],
  );
});

it("keeps the mafty repository private without secret scanning", async () => {
  const repository = (await renderStack("main")).find(
    ({ name, type }) =>
      type === "github:index/repository:Repository" && name === "mafty",
  );

  assert.equal(repository?.inputs.visibility, "private");
  assert.equal(repository?.inputs.securityAndAnalysis, undefined);
});

it("creates only the AWS account of a repository named after a stack", async () => {
  const resources = await renderStack("foo");

  assert.deepEqual(
    resources
      .filter(({ custom }) => !custom)
      .map(({ name, type }) => [type, name]),
    [["infrastructure:aws:Account", "foo"]],
  );
});
