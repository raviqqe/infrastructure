import { createGithubRepository } from "./github.ts";

createGithubRepository({
  description: "Oxlint configuration",
  name: "oxlint-config",
});

createGithubRepository({
  description: "pick + cat = piccat",
  homepageUrl: "https://raviqqe.com/piccat/piccat",
  name: "piccat",
});

createGithubRepository({
  description: "Today I learned",
  name: "til",
});
