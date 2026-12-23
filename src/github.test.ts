import assert from "node:assert/strict";
import { it } from "node:test";
import { type ResourceTransformationArgs, runtime } from "@pulumi/pulumi";
import { GithubRepository } from "./github.ts";

const renderRepository = async (
  args: ConstructorParameters<typeof GithubRepository>[1],
) => {
  const resources: ResourceTransformationArgs[] = [];

  await runtime.setMocks(
    {
      call: ({ inputs }) => inputs,
      newResource: ({ inputs, name }) => ({ id: name, state: inputs }),
    },
    "infrastructure",
    "main",
    true,
  );

  const component = new GithubRepository("foo", args, {
    transformations: [
      (resource) => {
        resources.push(resource);
        return undefined;
      },
    ],
  });
  await runtime.disconnect();

  return { component, resources };
};

it("creates the resources of a repository under its component", async () => {
  const { component, resources } = await renderRepository({
    description: "Foo",
  });

  const children = resources.filter(({ resource }) => resource !== component);

  assert.deepEqual(
    children.map(({ name, type }) => [type, name]),
    [
      ["github:index/repository:Repository", "foo"],
      ["github:index/repositoryRuleset:RepositoryRuleset", "foo-commit-sign"],
      [
        "github:index/repositoryVulnerabilityAlerts:RepositoryVulnerabilityAlerts",
        "foo",
      ],
      ["command:local:Command", "foo-immutable-releases"],
    ],
  );
  for (const { opts } of children) {
    assert.equal(opts.parent, component);
  }
});

it("enables GitHub Pages of a repository", async () => {
  const { component, resources } = await renderRepository({
    pages: { buildType: "workflow" },
  });

  assert.partialDeepStrictEqual(
    resources.find(
      ({ type }) => type === "github:index/repositoryPages:RepositoryPages",
    ),
    {
      name: "foo",
      opts: { deleteBeforeReplace: true, parent: component },
      props: { buildType: "workflow" },
    },
  );
});

it("creates a private repository without secret scanning", async () => {
  const { resources } = await renderRepository({
    securityAndAnalysis: undefined,
    visibility: "private",
  });

  const repository = resources.find(
    ({ type }) => type === "github:index/repository:Repository",
  );

  assert.equal(repository?.props.visibility, "private");
  assert.equal(repository?.props.securityAndAnalysis, undefined);
});
