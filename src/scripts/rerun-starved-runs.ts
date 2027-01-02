import { log } from "node:console";
import { env } from "node:process";
import { createRestGithubClient } from "./rerun-starved-runs/rest-github-client.ts";
import { rerunStarvedRuns } from "./rerun-starved-runs/starved-runs.ts";

if (!env.GH_TOKEN) {
  throw new Error("GitHub token not set");
}

await rerunStarvedRuns(createRestGithubClient(env.GH_TOKEN), {
  log,
  now: new Date(),
});
