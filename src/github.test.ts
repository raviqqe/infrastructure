import assert from "node:assert/strict";
import { it } from "node:test";
import {
  type ResourceTransformationArgs,
  rootStackResource,
  runtime,
} from "@pulumi/pulumi";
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

it("keeps the identity of resources moved from the stack into a component", async () => {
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
    assert.deepEqual(opts.aliases, [{ parent: rootStackResource }]);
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
