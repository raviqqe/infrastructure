import { getStack } from "@pulumi/pulumi";
import { AwsAccount } from "./aws.ts";
import { GithubRepository } from "./github.ts";

const stack = getStack();

if (stack === "main") {
  new GithubRepository("enable-homebrew", {
    description: "GitHub Action to enable Homebrew in Ubuntu images",
    import: "enable-homebrew",
  });

  new GithubRepository("englia", {
    description: "English dictionary for English learners",
    homepageUrl: "https://englia.app/",
    import: "englia",
    pages: { buildType: "workflow" },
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

  new GithubRepository("monza-editor", {
    description: "The textarea element with syntax highlight",
    homepageUrl: "https://raviqqe.com/monza-editor/",
    import: "monza-editor",
    pages: { buildType: "workflow" },
    topics: ["editor", "javascript", "lightweight", "typescript"],
  }).createReleaseEnvironment();

  new GithubRepository("muffet", {
    description: "Fast website link checker in Go",
    homepageUrl: "https://raviqqe.com/muffet",
    import: "muffet",
    pages: { buildType: "workflow" },
    topics: ["golang", "linter", "website"],
  }).createReleaseEnvironment();

  new GithubRepository("oxlint-config", {
    description: "Oxlint configuration",
  }).createReleaseEnvironment();

  new GithubRepository("piccat", {
    description: "pick + cat = piccat",
    homepageUrl: "https://raviqqe.com/piccat/piccat",
  }).createReleaseEnvironment();

  new GithubRepository("rnm", {
    description:
      "Rename everything in {camel,kebab,shout,snake,etc.}cases in your code base",
    import: "rnm",
  });

  new GithubRepository("til", { description: "Today I learned" });
} else if (stack === "mafty") {
  const githubRepository = new GithubRepository("mafty", {
    pages: { buildType: "workflow" },
    visibility: "private",
  });

  new AwsAccount("mafty", {
    releaseEnvironment: githubRepository.createReleaseEnvironment(),
    repository: githubRepository.repository,
  });
} else if (stack === "onerpc") {
  const githubRepository = new GithubRepository("onerpc", {
    description: "The router-less serverless RPC framework for TypeScript",
    homepageUrl: "https://raviqqe.github.io/onerpc",
    pages: { buildType: "workflow" },
    topics: ["aws-lambda", "edge-computing", "nextjs", "rpc", "typescript"],
  });

  new AwsAccount("onerpc", {
    releaseEnvironment: githubRepository.createReleaseEnvironment(),
    repository: githubRepository.repository,
  });
}
