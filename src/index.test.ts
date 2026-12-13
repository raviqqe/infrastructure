import assert from "node:assert/strict";
import { it } from "node:test";
import { runtime } from "@pulumi/pulumi";

it("requires signed commits on every branch of every repository", async () => {
  const repositories: string[] = [];
  const rulesets = new Map<string, unknown>();

  await runtime.setMocks(
    {
      call: ({ inputs }) => inputs,
      newResource: ({ inputs, name, type }) => {
        if (type === "github:index/repository:Repository") {
          repositories.push(name);
        } else if (
          type === "github:index/repositoryRuleset:RepositoryRuleset"
        ) {
          rulesets.set(name, inputs);
        }

        return { id: name, state: inputs };
      },
    },
    "infrastructure",
    "main",
    true,
  );

  await import("./index.ts");
  await runtime.disconnect();

  assert.ok(repositories.length > 0);
  for (const repository of repositories) {
    assert.deepEqual(rulesets.get(`${repository}-signed-commits`), {
      conditions: { refName: { excludes: [], includes: ["~ALL"] } },
      enforcement: "active",
      name: "signed-commits",
      repository,
      rules: { requiredSignatures: true },
      target: "branch",
    });
  }
});
