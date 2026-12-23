import { getStack } from "@pulumi/pulumi";
import { AwsAccount } from "./aws.ts";
import {
  GithubRepository,
  GithubRepositoryWithReleaseEnvironment,
} from "./github.ts";

const stack = getStack();

if (stack === "main") {
  new GithubRepository("enable-homebrew", {
    description: "GitHub Action to enable Homebrew in Ubuntu images",
    import: "enable-homebrew",
  });

  new GithubRepository("gherkin2markdown", {
    description: "Gherkin to Markdown converter",
    import: "gherkin2markdown",
    topics: ["cucumber", "gherkin", "markdown"],
  });

  new GithubRepository("hamt", {
    description: "Immutable and Memory-Efficient Maps and Sets in Go",
    import: "hamt",
    topics: ["functional-programming", "go", "hamt", "immutable", "map", "set"],
  });

  new GithubRepositoryWithReleaseEnvironment("monza-editor", {
    description: "The textarea element with syntax highlight",
    homepageUrl: "https://raviqqe.com/monza-editor/",
    import: "monza-editor",
    pages: { buildType: "workflow" },
    topics: ["editor", "javascript", "lightweight", "typescript"],
  });

  new GithubRepositoryWithReleaseEnvironment("muffet", {
    description: "Fast website link checker in Go",
    homepageUrl: "https://raviqqe.com/muffet",
    import: "muffet",
    pages: { buildType: "workflow" },
    topics: ["golang", "linter", "website"],
  });

  new GithubRepositoryWithReleaseEnvironment("oxlint-config", {
    description: "Oxlint configuration",
  });

  new GithubRepositoryWithReleaseEnvironment("piccat", {
    description: "pick + cat = piccat",
    homepageUrl: "https://raviqqe.com/piccat/piccat",
  });

  new GithubRepository("rnm", {
    description:
      "Rename everything in {camel,kebab,shout,snake,etc.}cases in your code base",
    import: "rnm",
  });

  new GithubRepository("til", { description: "Today I learned" });
} else if (stack === "mafty") {
  const { releaseEnvironment, repository } =
    new GithubRepositoryWithReleaseEnvironment("mafty", {
      pages: { buildType: "workflow" },
      visibility: "private",
    });

  new AwsAccount("mafty", { releaseEnvironment, repository });
} else if (stack === "onerpc") {
  const { releaseEnvironment, repository } =
    new GithubRepositoryWithReleaseEnvironment("onerpc", {
      description: "The router-less serverless RPC framework for TypeScript",
      homepageUrl: "https://raviqqe.github.io/onerpc",
      pages: { buildType: "workflow" },
      topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
    });

  new AwsAccount("onerpc", { releaseEnvironment, repository });
}
