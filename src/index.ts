import { getStack } from "@pulumi/pulumi";
import { AwsAccount } from "./aws.ts";
import { GcpProject } from "./gcp.ts";
import { GithubOrganization, GithubRepository } from "./github.ts";

const firebaseHostingRoles = [
  "datastore.indexAdmin",
  "firebasehosting.admin",
  "firebaserules.admin",
  "serviceusage.apiKeysViewer",
  "serviceusage.serviceUsageConsumer",
];

const stack = getStack();

if (stack === "main") {
  new GithubRepository("enable-homebrew", {
    description: "GitHub Action to enable Homebrew in Ubuntu images",
  });

  const englia = new GithubRepository("englia", {
    description: "English dictionary for English learners",
    homepageUrl: "https://englia.app/",
    pages: { buildType: "workflow" },
  });

  new GcpProject("englia", {
    project: "dictionary-d4b4f",
    releaseEnvironment: englia.createReleaseEnvironment(),
    repository: englia.repository,
    roles: [
      "datastore.indexAdmin",
      "firebaserules.admin",
      "serviceusage.serviceUsageConsumer",
    ],
  });

  new GithubRepository("eslint-config", {}).createReleaseEnvironment();

  new GithubRepository("gherkin-format", {
    description: "Gherkin code formatter",
  });

  new GithubRepository("gherkin2markdown", {
    description: "Gherkin to Markdown converter",
    topics: ["cucumber", "gherkin", "markdown"],
  });

  new GithubRepository("hamt", {
    description: "Immutable and Memory-Efficient Maps and Sets in Go",
    topics: ["functional-programming", "go", "hamt", "immutable", "map", "set"],
  });

  new GithubRepository("hidash", {
    description: "Lodash-like library for the Web API",
  }).createReleaseEnvironment();

  new GithubRepository("loscore", {
    description: "Yet another utility library in TypeScript.",
    homepageUrl: "https://raviqqe.github.io/loscore/",
    pages: { buildType: "workflow" },
  }).createReleaseEnvironment();

  new GithubRepository("monza-editor", {
    description: "The textarea element with syntax highlight",
    homepageUrl: "https://raviqqe.com/monza-editor/",
    pages: { buildType: "workflow" },
    topics: ["editor", "javascript", "lightweight", "typescript"],
  }).createReleaseEnvironment();

  new GithubRepository("muffet", {
    description: "Fast website link checker in Go",
    homepageUrl: "https://raviqqe.com/muffet",
    pages: { buildType: "workflow" },
    topics: ["golang", "linter", "website"],
  }).createReleaseEnvironment();

  new GithubRepository("oxlint-config", {
    description: "Oxlint configuration",
  }).createReleaseEnvironment();

  new GithubRepository("parcom", {
    description: "Parser combinators in Go",
    homepageUrl: "https://godoc.org/github.com/raviqqe/parcom",
    topics: ["golang", "parser"],
  });

  new GithubRepository("parsdown", {
    description:
      "Parser combinator for hierarchical tokens written in TypeScript",
  }).createReleaseEnvironment();

  new GithubRepository("piccat", {
    description: "pick + cat = piccat",
    homepageUrl: "https://raviqqe.com/piccat/piccat",
  }).createReleaseEnvironment();

  new GithubRepository("picolight", {
    description: "The tiny syntax highlighting library for dynamic input",
    homepageUrl: "https://raviqqe.com/picolight/",
    pages: { buildType: "workflow" },
    topics: ["syntax-highlighting", "typescript"],
  }).createReleaseEnvironment();

  const pomodoro = new GithubRepository("pomodoro", {
    description: "Pomodoro timer with performance tracking",
    homepageUrl: "https://pomodoro.code2d.org",
    topics: ["pomodoro"],
  });

  new GcpProject("pomodoro", {
    import: true,
    project: "pomodoro-b3526",
    releaseEnvironment: pomodoro.createReleaseEnvironment(),
    repository: pomodoro.repository,
    roles: firebaseHostingRoles,
  });

  new GithubRepository("prompt-engine", {}).createReleaseEnvironment();

  new GithubRepository("react-hooks", {
    description: "My React hooks",
  }).createReleaseEnvironment();

  new GithubRepository("rnm", {
    description:
      "Rename everything in {camel,kebab,shout,snake,etc.}cases in your code base",
  });

  new GithubRepository("rpm", {
    description: "RPM (Requests Per Minute) reporter in Go",
    topics: ["http", "rpm"],
  });

  const selfTalk = new GithubRepository("self-talk", {
    description: "Talk to yourself",
    homepageUrl: "https://notes.code2d.org",
    topics: [
      "clean-architecture",
      "firebase",
      "note-taking",
      "react",
      "typescript",
    ],
  });

  new GcpProject("self-talk", {
    import: true,
    project: "self-talk-3097a",
    releaseEnvironment: selfTalk.createReleaseEnvironment(),
    repository: selfTalk.repository,
    roles: [
      ...firebaseHostingRoles,
      "firebasestorage.viewer",
      "storage.bucketViewer",
    ],
  });

  const tasks = new GithubRepository("tasks", {
    description: "Simple task management app",
    homepageUrl: "https://tasks.code2d.org",
    topics: ["firebase", "pwa", "task-manager", "web"],
  });

  new GcpProject("tasks", {
    import: true,
    project: "tasks-3e65d",
    releaseEnvironment: tasks.createReleaseEnvironment(),
    repository: tasks.repository,
    roles: firebaseHostingRoles,
  });

  new GithubRepository("til", { description: "Today I learned" });

  const cloeLang = new GithubOrganization("cloe-lang", {
    billingEmail: "raviqqe@gmail.com",
    blog: "https://cloe-lang.org",
    description: "The timeless functional programming language",
    name: "Cloe programming language",
  });

  new GithubRepository("cloe", {
    description: "Cloe programming language",
    homepageUrl: "https://cloe-lang.org",
    organization: cloeLang,
    pages: { buildType: "legacy", source: { branch: "gh-pages", path: "/" } },
    topics: [
      "asynchronous",
      "concurrent",
      "functional",
      "language",
      "lazy",
      "parallel",
      "reactive",
    ],
  });

  new GithubRepository("doc", {
    description: "Documentation of Cloe programming language",
    homepageUrl: "https://cloe-lang.org",
    organization: cloeLang,
    pages: { buildType: "workflow", cname: "cloe-lang.org" },
    topics: ["documentation", "offline"],
  });

  new GithubRepository("examples", {
    codeScanning: false,
    description: "Example command written in Cloe programming language",
    organization: cloeLang,
  });

  new GithubRepository("icon", {
    description: "Icon of Cloe programming language",
    organization: cloeLang,
    topics: ["icon", "svg"],
  });

  const einLang = new GithubOrganization("ein-lang", {
    billingEmail: "raviqqe@gmail.com",
    location: "On the Internet",
    name: "Ein programming language",
  });

  new GithubRepository("core", {
    description: "Standard library for Ein programming language",
    organization: einLang,
  });

  new GithubRepository("ein", {
    description: "The functional programming language for scalable development",
    homepageUrl: "https://ein-lang.org",
    organization: einLang,
    pages: {
      buildType: "legacy",
      cname: "ein-lang.org",
      source: { branch: "main", path: "/docs" },
    },
    topics: ["functional-programming", "language"],
  });

  new GithubRepository("ein.vim", {
    codeScanning: false,
    organization: einLang,
  });

  new GithubRepository("eir", { organization: einLang });

  new GithubRepository("os", { organization: einLang });

  new GithubRepository("sample-dependency-package", {
    codeScanning: false,
    description: "Sample dependency package for testing",
    organization: einLang,
  });

  new GithubRepository("sample-package", {
    codeScanning: false,
    description: "Sample package for testing",
    organization: einLang,
  });

  const penLang = new GithubOrganization("pen-lang", {
    billingEmail: "raviqqe@gmail.com",
    name: "Pen programming language",
  });

  new GithubRepository("pen", {
    description:
      "The parallel, concurrent, and functional programming language for scalable software development",
    homepageUrl: "https://pen-lang.org",
    organization: penLang,
    pages: { buildType: "workflow", cname: "pen-lang.org" },
    topics: [
      "concurrency",
      "functional",
      "go",
      "language",
      "programming-language",
      "rust",
      "statically-typed",
      "wasm",
    ],
  }).createReleaseEnvironment();

  new GithubRepository("pen.vim", {
    codeScanning: false,
    organization: penLang,
  });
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
