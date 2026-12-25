import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { it } from "node:test";
import { runtime } from "@pulumi/pulumi";

const accountStacks = ["mafty", "onerpc"];
const organizations = ["cloe-lang", "ein-lang", "pen-lang"];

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

  for (const organization of organizations) {
    runtime.setConfig(`infrastructure:${organization}-token`, "token");
  }

  await import(`./index.ts?${randomUUID()}`);
  await runtime.disconnect();

  return resources;
};

for (const stack of ["main", ...accountStacks]) {
  it(`requires signed commits on every branch of every repository in the ${stack} stack`, async () => {
    const resources = await renderStack(stack);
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
}

it("creates no AWS resources in the main stack", async () => {
  assert.deepEqual(
    (await renderStack("main")).filter(({ type }) =>
      type.split(":").includes("aws"),
    ),
    [],
  );
});

for (const stack of accountStacks) {
  it(`creates only the ${stack} repository and its AWS account in the ${stack} stack`, async () => {
    assert.deepEqual(
      (await renderStack(stack))
        .filter(({ custom }) => !custom)
        .map(({ name, type }) => [type, name])
        .sort(),
      [
        ["infrastructure:aws:Account", stack],
        ["infrastructure:github:Repository", stack],
      ],
    );
  });
}

it("keeps the mafty repository private without secret scanning", async () => {
  const repository = (await renderStack("mafty")).find(
    ({ type }) => type === "github:index/repository:Repository",
  );

  assert.equal(repository?.inputs.visibility, "private");
  assert.equal(repository?.inputs.securityAndAnalysis, undefined);
});

it("manages the settings of every organization in the main stack", async () => {
  assert.deepEqual(
    (await renderStack("main"))
      .filter(
        ({ type }) =>
          type === "github:index/organizationSettings:OrganizationSettings",
      )
      .map(({ name }) => name)
      .sort(),
    organizations,
  );
});
