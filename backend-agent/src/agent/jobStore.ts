import { randomUUID } from "crypto";

export type AgentStep = "ingest" | "extract" | "verify" | "flags" | "decide";
export type StepStatus = "pending" | "running" | "ok" | "warn" | "error";
export type JobStatus = "queued" | "running" | "needs_review" | "done" | "failed";

export interface JobProgressItem {
  step: AgentStep;
  status: StepStatus;
  message?: string;
  at: string;
}

export interface AgentJob {
  id: string;
  status: JobStatus;
  currentStep: AgentStep;
  createdAt: string;

  input: {
    filePath: string;
    customerName?: string | null;
  };

  // artifacts
  text?: string;
  extraction?: any;
  verification?: any;
  flags?: any[];
  warnings?: string[];

  progress: JobProgressItem[];
  error?: string;
  
    decision?: {
    decision: "APPROVE" | "NEEDS_HUMAN_REVIEW" | "REQUEST_MORE_INFO" | "ESCALATE_SECURITY" | "ESCALATE_COMMERCIAL";
    reviewReadinessScore: number; // 0..100
    reasons: string[];
    nextActions: Array<{ type: string; title: string; why: string }>;
    escalateTo: string[];
  };
}

const jobs = new Map<string, AgentJob>();

export function createJob(input: AgentJob["input"]): AgentJob {
  const id = randomUUID();
  const now = new Date().toISOString();

  const job: AgentJob = {
    id,
    status: "queued",
    currentStep: "ingest",
    createdAt: now,
    input,
    progress: [{ step: "ingest", status: "pending", at: now }],
  };

  jobs.set(id, job);
  return job;
}

export function getJob(id: string): AgentJob | null {
  return jobs.get(id) || null;
}

export function updateJob(id: string, patch: Partial<AgentJob>): AgentJob | null {
  const job = jobs.get(id);
  if (!job) return null;
  const updated: AgentJob = { ...job, ...patch };
  jobs.set(id, updated);
  return updated;
}

export function pushProgress(id: string, item: Omit<JobProgressItem, "at">): AgentJob | null {
  const job = jobs.get(id);
  if (!job) return null;
  job.progress.push({ ...item, at: new Date().toISOString() });
  jobs.set(id, job);
  return job;
}
