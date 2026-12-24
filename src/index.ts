import { getStack } from "@pulumi/pulumi";
import { AwsAccount } from "./aws.ts";
import { GithubOrganization, GithubRepository } from "./github.ts";

const stack = getStack();

if (stack === "main") {
  new GithubRepository("enable-homebrew", {
    description: "GitHub Action to enable Homebrew in Ubuntu images",
  });

  new GithubRepository("englia", {
    description: "English dictionary for English learners",
    homepageUrl: "https://englia.app/",
    pages: { buildType: "workflow" },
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

  new GithubRepository("pomodoro", {
    description: "Pomodoro timer with performance tracking",
    homepageUrl: "https://pomodoro.code2d.org",
    topics: ["pomodoro"],
  }).createReleaseEnvironment();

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

  new GithubRepository("self-talk", {
    description: "Talk to yourself",
    homepageUrl: "https://notes.code2d.org",
    topics: [
      "clean-architecture",
      "firebase",
      "note-taking",
      "react",
      "typescript",
    ],
  }).createReleaseEnvironment();

  new GithubRepository("tasks", {
    description: "Simple task management app",
    homepageUrl: "https://tasks.code2d.org",
    topics: ["firebase", "pwa", "task-manager", "web"],
  }).createReleaseEnvironment();

  new GithubRepository("til", { description: "Today I learned" });

  const cloeLang = new GithubOrganization("cloe-lang", {
    billingEmail: "raviqqe@gmail.com",
    blog: "https://cloe-lang.org",
    description: "The timeless functional programming language",
    import: "34500169",
    name: "Cloe programming language",
  });

  new GithubRepository("cloe", {
    description: "Cloe programming language",
    homepageUrl: "https://cloe-lang.org",
    import: "cloe",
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
    import: "doc",
    organization: cloeLang,
    pages: { buildType: "workflow", cname: "cloe-lang.org" },
    topics: ["documentation", "offline"],
  });

  new GithubRepository("examples", {
    codeScanning: false,
    description: "Example command written in Cloe programming language",
    import: "examples",
    organization: cloeLang,
  });

  new GithubRepository("icon", {
    description: "Icon of Cloe programming language",
    import: "icon",
    organization: cloeLang,
    topics: ["icon", "svg"],
  });

  const einLang = new GithubOrganization("ein-lang", {
    billingEmail: "raviqqe@gmail.com",
    import: "45730007",
    location: "On the Internet",
    name: "Ein programming language",
  });

  new GithubRepository("core", {
    description: "Standard library for Ein programming language",
    import: "core",
    organization: einLang,
  });

  new GithubRepository("ein", {
    description: "The functional programming language for scalable development",
    homepageUrl: "https://ein-lang.org",
    import: "ein",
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
    import: "ein.vim",
    organization: einLang,
  });

  new GithubRepository("eir", { import: "eir", organization: einLang });

  new GithubRepository("os", { import: "os", organization: einLang });

  new GithubRepository("sample-dependency-package", {
    codeScanning: false,
    description: "Sample dependency package for testing",
    import: "sample-dependency-package",
    organization: einLang,
  });

  new GithubRepository("sample-package", {
    codeScanning: false,
    description: "Sample package for testing",
    import: "sample-package",
    organization: einLang,
  });

  const penLang = new GithubOrganization("pen-lang", {
    billingEmail: "raviqqe@gmail.com",
    import: "79775055",
    name: "Pen programming language",
  });

  new GithubRepository("homebrew-pen", {
    homepageUrl: "https://pen-lang.org",
    import: "homebrew-pen",
    organization: penLang,
  });

  new GithubRepository("pen", {
    description:
      "The parallel, concurrent, and functional programming language for scalable software development",
    homepageUrl: "https://pen-lang.org",
    import: "pen",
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
    import: "pen.vim",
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
