import { GithubRepository } from "./github.ts";

new GithubRepository("oxlint-config", { description: "Oxlint configuration" });

new GithubRepository("piccat", {
  description: "pick + cat = piccat",
  homepageUrl: "https://raviqqe.com/piccat/piccat",
});

new GithubRepository("til", { description: "Today I learned" });
