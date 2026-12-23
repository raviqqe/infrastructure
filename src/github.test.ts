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
      [
        "github:index/repositoryDependabotSecurityUpdates:RepositoryDependabotSecurityUpdates",
        "foo",
      ],
      [
        "github:index/actionsRepositoryPermissions:ActionsRepositoryPermissions",
        "foo",
      ],
      [
        "github:index/workflowRepositoryPermissions:WorkflowRepositoryPermissions",
        "foo",
      ],
      ["command:local:Command", "foo-immutable-releases"],
      [
        "github:index/repositoryEnvironment:RepositoryEnvironment",
        "foo-release",
      ],
      [
        "github:index/repositoryEnvironmentDeploymentPolicy:RepositoryEnvironmentDeploymentPolicy",
        "foo-release-main",
      ],
    ],
  );
  for (const { opts } of children) {
    assert.equal(opts.parent, component);
  }
});

it("enables Dependabot security updates after vulnerability alerts", async () => {
  const { resources } = await renderRepository({});

  assert.partialDeepStrictEqual(
    resources.find(
      ({ type }) =>
        type ===
        "github:index/repositoryDependabotSecurityUpdates:RepositoryDependabotSecurityUpdates",
    ),
    {
      opts: {
        deleteBeforeReplace: true,
        dependsOn: [
          resources.find(
            ({ type }) =>
              type ===
              "github:index/repositoryVulnerabilityAlerts:RepositoryVulnerabilityAlerts",
          )?.resource,
        ],
      },
      props: { enabled: true },
    },
  );
});

it("requires SHA pinning of all actions", async () => {
  const { resources } = await renderRepository({});

  assert.partialDeepStrictEqual(
    resources.find(
      ({ type }) =>
        type ===
        "github:index/actionsRepositoryPermissions:ActionsRepositoryPermissions",
    ),
    { props: { allowedActions: "all", shaPinningRequired: true } },
  );
});

it("restricts default workflow permissions", async () => {
  const { resources } = await renderRepository({});

  assert.partialDeepStrictEqual(
    resources.find(
      ({ type }) =>
        type ===
        "github:index/workflowRepositoryPermissions:WorkflowRepositoryPermissions",
    ),
    {
      props: {
        canApprovePullRequestReviews: false,
        defaultWorkflowPermissions: "read",
      },
    },
  );
});

it("allows only the main branch to deploy to the release environment", async () => {
  const { component, resources } = await renderRepository({});

  assert.partialDeepStrictEqual(
    resources.find(
      ({ type }) =>
        type === "github:index/repositoryEnvironment:RepositoryEnvironment",
    ),
    {
      name: "foo-release",
      opts: { parent: component },
      props: {
        deploymentBranchPolicy: {
          customBranchPolicies: true,
          protectedBranches: false,
        },
        environment: "release",
      },
    },
  );
  assert.partialDeepStrictEqual(
    resources.find(
      ({ type }) =>
        type ===
        "github:index/repositoryEnvironmentDeploymentPolicy:RepositoryEnvironmentDeploymentPolicy",
    ),
    {
      name: "foo-release-main",
      opts: { parent: component },
      props: {
        branchPattern: "main",
        environment: component.releaseEnvironment.environment,
      },
    },
  );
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
