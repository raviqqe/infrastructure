import assert from "node:assert/strict";
import { it } from "node:test";
import {
  type ComponentResourceOptions,
  type ResourceTransformationArgs,
  runtime,
} from "@pulumi/pulumi";
import {
  GithubRepository,
  GithubRepositoryWithReleaseEnvironment,
} from "./github.ts";

const renderComponent = async <Component extends GithubRepository>(
  createComponent: (options: ComponentResourceOptions) => Component,
) => {
  const registrations: runtime.MockResourceArgs[] = [];
  const resources: ResourceTransformationArgs[] = [];

  await runtime.setMocks(
    {
      call: ({ inputs }) => inputs,
      newResource: (registration) => {
        registrations.push(registration);

        return {
          id: registration.name,
          state: {
            ...registration.inputs,
            fullName: `raviqqe/${registration.name}`,
          },
        };
      },
    },
    "infrastructure",
    "main",
    true,
  );

  const component = createComponent({
    transformations: [
      (resource) => {
        resources.push(resource);
        return undefined;
      },
    ],
  });
  await runtime.disconnect();

  return { component, registrations, resources };
};

const renderRepository = (
  args: ConstructorParameters<typeof GithubRepository>[1],
) =>
  renderComponent(
    (options) =>
      new GithubRepositoryWithReleaseEnvironment("foo", args, options),
  );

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
      ["command:local:Command", "foo-private-vulnerability-reporting"],
      ["command:local:Command", "foo-code-scanning"],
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

it("enables immutable releases", async () => {
  const { registrations } = await renderRepository({});

  assert.deepEqual(
    registrations.find(({ name }) => name === "foo-immutable-releases")?.inputs,
    {
      create:
        'curl --fail-with-body --silent --show-error --request PUT --header "Authorization: Bearer $GH_TOKEN" https://api.github.com/repos/raviqqe/foo/immutable-releases',
      delete:
        'curl --fail-with-body --silent --show-error --request DELETE --header "Authorization: Bearer $GH_TOKEN" https://api.github.com/repos/raviqqe/foo/immutable-releases',
    },
  );
});

it("enables private vulnerability reporting", async () => {
  const { registrations } = await renderRepository({});

  assert.deepEqual(
    registrations.find(
      ({ name }) => name === "foo-private-vulnerability-reporting",
    )?.inputs,
    {
      create:
        'curl --fail-with-body --silent --show-error --request PUT --header "Authorization: Bearer $GH_TOKEN" https://api.github.com/repos/raviqqe/foo/private-vulnerability-reporting',
      delete:
        'curl --fail-with-body --silent --show-error --request DELETE --header "Authorization: Bearer $GH_TOKEN" https://api.github.com/repos/raviqqe/foo/private-vulnerability-reporting',
    },
  );
});

it("enables code scanning", async () => {
  const { registrations } = await renderRepository({});

  assert.deepEqual(
    registrations.find(({ name }) => name === "foo-code-scanning")?.inputs,
    {
      create: `curl --fail-with-body --silent --show-error --request PATCH --header "Authorization: Bearer $GH_TOKEN" --data '{"state":"configured"}' https://api.github.com/repos/raviqqe/foo/code-scanning/default-setup`,
      delete: `curl --fail-with-body --silent --show-error --request PATCH --header "Authorization: Bearer $GH_TOKEN" --data '{"state":"not-configured"}' https://api.github.com/repos/raviqqe/foo/code-scanning/default-setup`,
    },
  );
});

it("skips private vulnerability reporting of a private repository", async () => {
  const { registrations } = await renderRepository({ visibility: "private" });

  assert.equal(
    registrations.find(
      ({ name }) => name === "foo-private-vulnerability-reporting",
    ),
    undefined,
  );
});

it("skips code scanning of a private repository", async () => {
  const { registrations } = await renderRepository({ visibility: "private" });

  assert.equal(
    registrations.find(({ name }) => name === "foo-code-scanning"),
    undefined,
  );
});

it("creates a private repository without secret scanning", async () => {
  const { resources } = await renderRepository({ visibility: "private" });

  assert.partialDeepStrictEqual(
    resources.find(({ type }) => type === "github:index/repository:Repository"),
    { props: { securityAndAnalysis: undefined, visibility: "private" } },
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

it("imports the release environment of a repository", async () => {
  const { resources } = await renderRepository({ import: "foo" });

  assert.partialDeepStrictEqual(
    resources.find(
      ({ type }) =>
        type === "github:index/repositoryEnvironment:RepositoryEnvironment",
    ),
    { opts: { import: "foo:release" } },
  );
});

for (const args of [{}, { import: "foo" }]) {
  it(`creates no environment of a repository without a release environment${args.import ? " on import" : ""}`, async () => {
    const { resources } = await renderComponent(
      (options) => new GithubRepository("foo", args, options),
    );

    assert.ok(resources.length > 0);
    assert.deepEqual(
      resources.filter(({ type }) => type.includes("Environment")),
      [],
    );
  });
}
