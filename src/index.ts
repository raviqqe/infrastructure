import { getCallerIdentity } from "@pulumi/aws";
import { getStack } from "@pulumi/pulumi";
import { AwsAccount } from "./aws.ts";
import { GithubRepository } from "./github.ts";

const stack = getStack();

if (stack === "main") {
  new GithubRepository("mafty", {
    import: "mafty",
    pages: { buildType: "workflow" },
    releasePolicyImport: "mafty:release:69789477",
    securityAndAnalysis: undefined,
    visibility: "private",
  });

  new GithubRepository("onerpc", {
    description: "The router-less serverless RPC framework for TypeScript",
    homepageUrl: "https://raviqqe.github.io/onerpc",
    pages: { buildType: "workflow" },
    topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
  });

  new GithubRepository("oxlint-config", {
    description: "Oxlint configuration",
  });

  new GithubRepository("piccat", {
    description: "pick + cat = piccat",
    homepageUrl: "https://raviqqe.com/piccat/piccat",
    releasePolicyImport: "piccat:release:70736200",
  });

  new GithubRepository("til", { description: "Today I learned" });
} else if (stack === "mafty") {
  new AwsAccount(stack, {
    importAccountId: (await getCallerIdentity()).accountId,
  });
} else {
  new AwsAccount(stack);
}
