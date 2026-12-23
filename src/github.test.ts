import assert from "node:assert/strict";
import { it } from "node:test";
import { type ResourceTransformationArgs, runtime } from "@pulumi/pulumi";
import { GithubRepository } from "./github.ts";

it("creates the resources of a repository under its component", async () => {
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
  }
});
