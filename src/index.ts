import { getCallerIdentity, Provider } from "@pulumi/aws";
import { AwsAccount } from "./aws.ts";
import { GithubRepository } from "./github.ts";

const onerpc = new GithubRepository("onerpc", {
  description: "The router-less serverless RPC framework for TypeScript",
  homepageUrl: "https://raviqqe.github.io/onerpc",
  import: "onerpc",
  pages: { buildType: "workflow" },
  topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
});

const onerpcProvider = new Provider("onerpc", { region: "us-west-2" });

new AwsAccount(
  "onerpc",
  {
    accountId: (await getCallerIdentity({}, { provider: onerpcProvider }))
      .accountId,
    repository: onerpc.repository,
  },
  { provider: onerpcProvider },
);

new GithubRepository("oxlint-config", { description: "Oxlint configuration" });

new GithubRepository("piccat", {
  description: "pick + cat = piccat",
  homepageUrl: "https://raviqqe.com/piccat/piccat",
});

new GithubRepository("til", { description: "Today I learned" });
