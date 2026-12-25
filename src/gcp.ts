import { iam, Provider, projects, serviceaccount } from "@pulumi/gcp";
import {
  ActionsEnvironmentVariable,
  getUserOutput,
  type Repository,
  type RepositoryEnvironment,
} from "@pulumi/github";
import {
  all,
  ComponentResource,
  type ComponentResourceOptions,
  interpolate,
} from "@pulumi/pulumi";

export class GcpProject extends ComponentResource {
  constructor(
    name: string,
    {
      project,
      releaseEnvironment,
      repository,
      roles,
    }: {
      project: string;
      releaseEnvironment: RepositoryEnvironment;
      repository: Repository;
      roles: string[];
    },
    options?: ComponentResourceOptions,
  ) {
    super(
      "infrastructure:gcp:Project",
      name,
      {},
      {
        ...options,
        providers: [
          new Provider(name, {
            billingProject: project,
            project,
            userProjectOverride: true,
          }),
        ],
      },
    );

    const owner = getUserOutput({ username: "raviqqe" }, { parent: this });

    const services = ["iam", "iamcredentials", "sts"].map(
      (service) =>
        new projects.Service(
          `${name}-${service}`,
          { disableOnDestroy: false, service: `${service}.googleapis.com` },
          { parent: this },
        ),
    );

    const pool = new iam.WorkloadIdentityPool(
      `${name}-firebase-release`,
      { workloadIdentityPoolId: "firebase-release" },
      { dependsOn: services, parent: this, protect: true },
    );

    const provider = new iam.WorkloadIdentityPoolProvider(
      `${name}-github`,
      {
        attributeCondition: all([
          interpolate`assertion.repository_owner_id == '${owner.id}'`,
          interpolate`assertion.repository_id == '${repository.repoId}'`,
          interpolate`assertion.environment == '${releaseEnvironment.environment}'`,
          "assertion.event_name == 'push'",
          "assertion.ref == 'refs/heads/main'",
          interpolate`assertion.workflow_ref == '${repository.fullName}/.github/workflows/release.yaml@refs/heads/main'`,
        ]).apply((conditions) => conditions.join(" && ")),
        attributeMapping: {
          "attribute.environment": "assertion.environment",
          "attribute.event_name": "assertion.event_name",
          "attribute.owner_id": "assertion.repository_owner_id",
          "attribute.ref": "assertion.ref",
          "attribute.repository_id": "assertion.repository_id",
          "attribute.workflow_ref": "assertion.workflow_ref",
          "google.subject": "assertion.sub",
        },
        oidc: { issuerUri: "https://token.actions.githubusercontent.com" },
        workloadIdentityPoolId: pool.workloadIdentityPoolId,
        workloadIdentityPoolProviderId: "github",
      },
      { parent: this, protect: true },
    );

    const account = new serviceaccount.Account(
      `${name}-firebase-deploy`,
      { accountId: "firebase-deploy" },
      { dependsOn: services, parent: this },
    );

    new serviceaccount.IAMMember(
      `${name}-firebase-deploy`,
      {
        member: interpolate`principalSet://iam.googleapis.com/${pool.name}/attribute.repository_id/${repository.repoId}`,
        role: "roles/iam.workloadIdentityUser",
        serviceAccountId: account.name,
      },
      { parent: this },
    );

    for (const role of roles) {
      new projects.IAMMember(
        `${name}-${role}`,
        { member: account.member, project, role: `roles/${role}` },
        { parent: this },
      );
    }

    new ActionsEnvironmentVariable(
      `${name}-gcp-workload-identity-provider`,
      {
        environment: releaseEnvironment.environment,
        repository: repository.name,
        value: provider.name,
        variableName: "GCP_WORKLOAD_IDENTITY_PROVIDER",
      },
      { parent: this },
    );

    this.registerOutputs();
  }
}
