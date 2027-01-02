export interface Repository {
  archived: boolean;
  fullName: string;
}

export interface WorkflowRun {
  attempt: number;
  event: string;
  headBranch: string | null;
  id: number;
  workflowId: number;
  workflowPath: string;
}

export interface Job {
  conclusion: string | null;
  id: number;
}

export interface Annotation {
  message: string | null;
}

export interface GithubClient {
  getLatestRun: (
    repository: string,
    run: Pick<WorkflowRun, "event" | "headBranch" | "workflowId">,
  ) => Promise<WorkflowRun | undefined>;
  listAnnotations: (repository: string, jobId: number) => Promise<Annotation[]>;
  listCancelledRuns: (
    repository: string,
    createdSince: Date,
  ) => Promise<WorkflowRun[]>;
  listJobs: (
    repository: string,
    run: Pick<WorkflowRun, "attempt" | "id">,
  ) => Promise<Job[]>;
  listRepositories: () => Promise<Repository[]>;
  rerunFailedJobs: (repository: string, runId: number) => Promise<void>;
}
