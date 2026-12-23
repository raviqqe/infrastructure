import { getStack } from "@pulumi/pulumi";
import { AwsAccount } from "./aws.ts";
import { GithubRepository } from "./github.ts";

const stack = getStack();

if (stack === "main") {
  new GithubRepository("muffet", {
    description: "Fast website link checker in Go",
    hasReleaseEnvironment: true,
    homepageUrl: "https://raviqqe.com/muffet",
    import: "muffet",
    pages: { buildType: "workflow" },
    topics: ["golang", "linter", "website"],
  });

  new GithubRepository("oxlint-config", {
    description: "Oxlint configuration",
    hasReleaseEnvironment: true,
  });

  new GithubRepository("piccat", {
    description: "pick + cat = piccat",
    hasReleaseEnvironment: true,
    homepageUrl: "https://raviqqe.com/piccat/piccat",
  });

  new GithubRepository("til", { description: "Today I learned" });
} else if (stack === "mafty") {
  const { releaseEnvironment, repository } = new GithubRepository("mafty", {
    hasReleaseEnvironment: true,
    pages: { buildType: "workflow" },
    visibility: "private",
  });

  new AwsAccount("mafty", { releaseEnvironment, repository });
} else if (stack === "onerpc") {
  const { releaseEnvironment, repository } = new GithubRepository("onerpc", {
    description: "The router-less serverless RPC framework for TypeScript",
    hasReleaseEnvironment: true,
    homepageUrl: "https://raviqqe.github.io/onerpc",
    pages: { buildType: "workflow" },
    topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
  });

  new AwsAccount("onerpc", { releaseEnvironment, repository });
}
