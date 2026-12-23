import { Provider } from "@pulumi/aws";
import { AwsAccount } from "./aws.ts";
import { GithubRepository } from "./github.ts";

{
  const { releaseEnvironment, repository } = new GithubRepository("onerpc", {
    description: "The router-less serverless RPC framework for TypeScript",
    homepageUrl: "https://raviqqe.github.io/onerpc",
    pages: { buildType: "workflow" },
    releaseEnvironment: true,
    topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
  });
  const provider = new Provider("onerpc", { region: "us-west-2" });

  new AwsAccount("onerpc", { releaseEnvironment, repository }, { provider });
}

new GithubRepository("oxlint-config", {
  description: "Oxlint configuration",
  releaseEnvironment: true,
});

new GithubRepository("piccat", {
  description: "pick + cat = piccat",
  homepageUrl: "https://raviqqe.com/piccat/piccat",
  releaseEnvironment: true,
  releasePolicyImport: "piccat:release:70736200",
});

new GithubRepository("til", { description: "Today I learned" });
