import assert from "node:assert/strict";
import { it } from "node:test";
import {
  type ResourceTransformationArgs,
  rootStackResource,
  runtime,
} from "@pulumi/pulumi";
import { GithubRepository } from "./github.ts";

it("keeps the identity of resources moved from the stack into a component", async () => {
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

  const component = new GithubRepository(
    "foo",
    { description: "Foo" },
    {
      transformations: [
        (resource) => {
          resources.push(resource);
          return undefined;
        },
      ],
    },
  );
  await runtime.disconnect();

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

  const component = new GithubRepository(
    "foo",
    { pages: { buildType: "workflow" } },
    {
      transformations: [
        (resource) => {
          resources.push(resource);
          return undefined;
        },
      ],
    },
  );
  await runtime.disconnect();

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
