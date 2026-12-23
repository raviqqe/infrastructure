import { getStack } from "@pulumi/pulumi";
import { AwsAccount } from "./aws.ts";
import { GithubRepository } from "./github.ts";

const stack = getStack();

if (stack === "main") {
  new GithubRepository("onerpc", {
    description: "The router-less serverless RPC framework for TypeScript",
    homepageUrl: "https://raviqqe.github.io/onerpc",
    pages: { buildType: "workflow" },
    topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
  });

  new GithubRepository("oxlint-config", {
    codeScanning: true,
    description: "Oxlint configuration",
  });

  new GithubRepository("piccat", {
    codeScanning: true,
    description: "pick + cat = piccat",
    homepageUrl: "https://raviqqe.com/piccat/piccat",
  });

  new GithubRepository("til", { description: "Today I learned" });
} else {
  new AwsAccount(stack);
}
