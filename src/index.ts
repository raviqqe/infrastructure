import { getCallerIdentity, Provider } from "@pulumi/aws";
import { AwsAccount } from "./aws.ts";
import { GithubRepository } from "./github.ts";

{
  const { repository } = new GithubRepository("onerpc", {
    description: "The router-less serverless RPC framework for TypeScript",
    homepageUrl: "https://raviqqe.github.io/onerpc",
    import: "onerpc",
    pages: { buildType: "workflow" },
    topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
  });
  const provider = new Provider("onerpc", { region: "us-west-2" });

  new AwsAccount(
    "onerpc",
    {
      accountId: (await getCallerIdentity({}, { provider })).accountId,
      repository,
    },
    { provider },
  );
}

new GithubRepository("oxlint-config", { description: "Oxlint configuration" });

new GithubRepository("piccat", {
  description: "pick + cat = piccat",
  homepageUrl: "https://raviqqe.com/piccat/piccat",
});

new GithubRepository("til", { description: "Today I learned" });
