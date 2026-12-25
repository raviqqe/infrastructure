import assert from "node:assert/strict";
import { before, it } from "node:test";
import { Repository, RepositoryEnvironment } from "@pulumi/github";
import { type ResourceTransformationArgs, runtime } from "@pulumi/pulumi";
import { GcpProject } from "./gcp.ts";

const registrations: runtime.MockResourceArgs[] = [];
const resources: ResourceTransformationArgs[] = [];

before(async () => {
  await runtime.setMocks(
    {
      call: ({ inputs, token }) =>
        token === "github:index/getUser:getUser"
          ? { id: "1", login: inputs.username }
          : inputs,
      newResource: (registration) => {
        registrations.push(registration);

        return {
          id: registration.name,
          state: {
            ...registration.inputs,
            fullName: "raviqqe/foo",
            member: `member:${registration.name}`,
            name: registration.inputs.name ?? `name:${registration.name}`,
            repoId: 2,
          },
        };
      },
    },
    "infrastructure",
    "main",
    true,
  );

  const repository = new Repository("foo", { name: "foo" });
  const releaseEnvironment = new RepositoryEnvironment("foo", {
    environment: "bar",
    repository: repository.name,
  });

  new GcpProject(
    "foo",
    {
      project: "baz",
      releaseEnvironment,
      repository,
      roles: ["firebaserules.admin", "datastore.indexAdmin"],
    },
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
});

it("bills requests to the given project", () => {
  assert.deepEqual(
    registrations.find(({ type }) => type === "pulumi:providers:gcp")?.inputs,
    { billingProject: "baz", project: "baz", userProjectOverride: "true" },
  );
});

it("uses the provider of the given project for all Google Cloud resources", () => {
  const providers = registrations
    .filter(({ type }) => type.startsWith("gcp:"))
    .map(({ provider }) => provider);

  assert.ok(providers.length > 0);
  for (const provider of providers) {
    assert.match(provider ?? "", /::pulumi:providers:gcp::foo::/);
  }
});

it("enables services without disabling them on deletion", () => {
  assert.deepEqual(
    registrations
      .filter(({ type }) => type === "gcp:projects/service:Service")
      .map(({ inputs }) => inputs),
    ["iam", "iamcredentials", "sts"].map((service) => ({
      disableOnDestroy: false,
      service: `${service}.googleapis.com`,
    })),
  );
});

it("enables services before creating identities", () => {
  const services = resources
    .filter(({ type }) => type === "gcp:projects/service:Service")
    .map(({ resource }) => resource);

  assert.equal(services.length, 3);
  for (const identityType of [
    "gcp:iam/workloadIdentityPool:WorkloadIdentityPool",
    "gcp:serviceaccount/account:Account",
  ]) {
    assert.deepEqual(
      resources.find(({ type }) => type === identityType)?.opts.dependsOn,
      services,
    );
  }
});

it("accepts only the release workflow of the repository on the main branch", () => {
  assert.deepEqual(
    registrations.find(
      ({ type }) =>
        type ===
        "gcp:iam/workloadIdentityPoolProvider:WorkloadIdentityPoolProvider",
    )?.inputs,
    {
      attributeCondition:
        "assertion.repository_owner_id == '1' && assertion.repository_id == '2' && assertion.environment == 'bar' && assertion.event_name == 'push' && assertion.ref == 'refs/heads/main' && assertion.workflow_ref == 'raviqqe/foo/.github/workflows/release.yaml@refs/heads/main'",
      attributeMapping: {
        "attribute.repository_id": "assertion.repository_id",
        "google.subject": "assertion.sub",
      },
      oidc: { issuerUri: "https://token.actions.githubusercontent.com" },
      workloadIdentityPoolId: "firebase-release",
      workloadIdentityPoolProviderId: "github",
    },
  );
});

it("allows only the repository to impersonate the service account", () => {
  assert.deepEqual(
    registrations
      .filter(({ type }) => type.startsWith("gcp:serviceaccount/iAM"))
      .map(({ inputs, type }) => [type, inputs]),
    [
      [
        "gcp:serviceaccount/iAMMember:IAMMember",
        {
          member:
            "principalSet://iam.googleapis.com/name:foo-firebase-release/attribute.repository_id/2",
          role: "roles/iam.workloadIdentityUser",
          serviceAccountId: "name:foo-firebase-deploy",
        },
      ],
    ],
  );
});

it("grants the given roles without removing other members of the project", () => {
  assert.deepEqual(
    registrations
      .filter(({ type }) => type.startsWith("gcp:projects/iAM"))
      .map(({ inputs, type }) => [type, inputs]),
    ["roles/firebaserules.admin", "roles/datastore.indexAdmin"].map((role) => [
      "gcp:projects/iAMMember:IAMMember",
      { member: "member:foo-firebase-deploy", project: "baz", role },
    ]),
  );
});

it("stores the workload identity provider in the given environment", () => {
  assert.deepEqual(
    registrations.find(
      ({ type }) =>
        type ===
        "github:index/actionsEnvironmentVariable:ActionsEnvironmentVariable",
    )?.inputs,
    {
      environment: "bar",
      repository: "foo",
      value: "name:foo-github",
      variableName: "GCP_WORKLOAD_IDENTITY_PROVIDER",
    },
  );
});

it("imports only identities and the variable of a repository", async () => {
  const repository = new Repository("qux", { name: "qux" });

  new GcpProject("qux", {
    import: true,
    project: "quux",
    releaseEnvironment: new RepositoryEnvironment("qux", {
      environment: "release",
      repository: repository.name,
    }),
    repository,
    roles: ["firebaserules.admin"],
  });
  await runtime.disconnect();

  assert.deepEqual(
    registrations
      .filter(({ id }) => id)
      .map(({ id, name }) => [name, id])
      .sort(),
    [
      [
        "qux-firebase-deploy",
        "projects/quux/serviceAccounts/firebase-deploy@quux.iam.gserviceaccount.com",
      ],
      [
        "qux-firebase-release",
        "projects/quux/locations/global/workloadIdentityPools/firebase-release",
      ],
      [
        "qux-gcp-workload-identity-provider",
        "qux:release:GCP_WORKLOAD_IDENTITY_PROVIDER",
      ],
      [
        "qux-github",
        "projects/quux/locations/global/workloadIdentityPools/firebase-release/providers/github",
      ],
    ],
  );
});
