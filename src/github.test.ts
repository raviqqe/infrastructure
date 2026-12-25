import assert from "node:assert/strict";
import { it } from "node:test";
import {
  type ComponentResourceOptions,
  type ResourceTransformationArgs,
  runtime,
} from "@pulumi/pulumi";
import { GithubOrganization, GithubRepository } from "./github.ts";

const render = async <T>(
  createComponent: (options: ComponentResourceOptions) => T,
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

  runtime.setConfig("infrastructure:foo-org-token", "token");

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
) => render((options) => new GithubRepository("foo", args, options));

const renderOrganization = () =>
  render(
    (options) =>
      new GithubOrganization(
        "foo-org",
        { billingEmail: "foo@example.com" },
        options,
      ),
  );

const renderOrganizationRepository = () =>
  render((options) => {
    const organization = new GithubOrganization(
      "foo-org",
      { billingEmail: "foo@example.com" },
      options,
    );

    return {
      organization,
      repository: new GithubRepository("foo", { organization }),
    };
  });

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
      ["github:index/repositoryRuleset:RepositoryRuleset", "foo-default"],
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
      ["command:local:Command", "foo-fork-pull-request-approval"],
      ["command:local:Command", "foo-code-scanning"],
    ],
  );
  for (const { opts } of children) {
    assert.equal(opts.parent, component);
  }
});

it("protects the default branch", async () => {
  const { registrations } = await renderRepository({});

  assert.deepEqual(
    registrations.find(({ name }) => name === "foo-default")?.inputs,
    {
      conditions: { refName: { excludes: [], includes: ["~DEFAULT_BRANCH"] } },
      enforcement: "active",
      name: "default",
      repository: "foo",
      rules: {
        deletion: true,
        nonFastForward: true,
        requiredCodeScanning: {
          requiredCodeScanningTools: [
            {
              alertsThreshold: "errors",
              securityAlertsThreshold: "high_or_higher",
              tool: "CodeQL",
            },
          ],
        },
      },
      target: "branch",
    },
  );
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

it("requires approval of workflow runs for all external contributors", async () => {
  const { registrations } = await renderRepository({});

  assert.deepEqual(
    registrations.find(({ name }) => name === "foo-fork-pull-request-approval")
      ?.inputs,
    {
      create: `curl --fail-with-body --silent --show-error --request PUT --header "Authorization: Bearer $GH_TOKEN" --data '{"approval_policy":"all_external_contributors"}' https://api.github.com/repos/raviqqe/foo/actions/permissions/fork-pr-contributor-approval`,
      delete: `curl --fail-with-body --silent --show-error --request PUT --header "Authorization: Bearer $GH_TOKEN" --data '{"approval_policy":"first_time_contributors"}' https://api.github.com/repos/raviqqe/foo/actions/permissions/fork-pr-contributor-approval`,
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

it("skips approval of workflow runs of a private repository", async () => {
  const { registrations } = await renderRepository({ visibility: "private" });

  assert.equal(
    registrations.find(({ name }) => name === "foo-fork-pull-request-approval"),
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

it("protects the default branch of a private repository without code scanning", async () => {
  const { registrations } = await renderRepository({ visibility: "private" });

  assert.deepEqual(
    registrations.find(({ name }) => name === "foo-default")?.inputs.rules,
    { deletion: true, nonFastForward: true },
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
  const { environment } = component.createReleaseEnvironment();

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
        environment,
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

it("skips only code scanning of a repository without supported languages", async () => {
  const { registrations } = await renderRepository({ codeScanning: false });

  assert.equal(
    registrations.find(({ name }) => name === "foo-code-scanning"),
    undefined,
  );
  assert.deepEqual(
    registrations.find(({ name }) => name === "foo-default")?.inputs.rules,
    { deletion: true, nonFastForward: true },
  );
  assert.ok(
    registrations.some(
      ({ name }) => name === "foo-private-vulnerability-reporting",
    ),
  );
  assert.ok(
    registrations.some(({ name }) => name === "foo-fork-pull-request-approval"),
  );
});

it("manages the settings of an organization", async () => {
  const { component, resources } = await renderOrganization();

  assert.partialDeepStrictEqual(
    resources.find(
      ({ type }) =>
        type === "github:index/organizationSettings:OrganizationSettings",
    ),
    {
      name: "foo-org",
      opts: { parent: component, protect: true },
      props: { billingEmail: "foo@example.com" },
    },
  );
});

it("authenticates as an organization with its own token", async () => {
  const { registrations } = await renderOrganization();

  assert.partialDeepStrictEqual(
    registrations.find(({ type }) => type === "pulumi:providers:github"),
    { inputs: { owner: "foo-org" }, name: "foo-org" },
  );
});

it("creates a repository under its organization", async () => {
  const { component, resources } = await renderOrganizationRepository();

  assert.equal(
    resources.find(({ resource }) => resource === component.repository)?.opts
      .parent,
    component.organization,
  );
});

it("manages the resources of a repository with the provider of its organization", async () => {
  const { registrations } = await renderOrganizationRepository();
  const resources = registrations.filter(({ type }) =>
    type.startsWith("github:"),
  );

  assert.ok(resources.length > 1);
  for (const { provider } of resources) {
    assert.match(provider ?? "", /::pulumi:providers:github::foo-org::/);
  }
});

it("calls the GitHub API with the token of an organization", async () => {
  const { registrations } = await renderOrganizationRepository();
  const commands = registrations.filter(
    ({ type }) => type === "command:local:Command",
  );

  assert.equal(commands.length, 4);
  for (const { inputs } of commands) {
    assert.match(inputs.create, /Bearer \$FOO_ORG_GH_TOKEN"/);
    assert.match(inputs.delete, /Bearer \$FOO_ORG_GH_TOKEN"/);
  }
});
