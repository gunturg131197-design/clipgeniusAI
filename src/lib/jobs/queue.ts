import { all, execute, get, newId, nowIso, run } from "@/lib/db";
import type { ProcessingJob } from "@/lib/types";
import { processJob } from "@/lib/jobs/pipeline";
import { publishJobUpdate } from "@/lib/jobs/events";

export interface EnqueueJobParams {
  userId: string;
  projectId?: string | null;
  clipId?: string | null;
  type: "analyze" | "render" | "captions";
  payload?: Record<string, unknown>;
  maxAttempts?: number;
}

export interface JobProgressReporter {
  progress: (percent: number, stage: string) => void;
}

interface WorkerGlobal {
  running?: boolean;
  kickScheduled?: boolean;
  currentJobId?: string | null;
}

const globalRef = globalThis as typeof globalThis & { __clipgeniusWorker?: WorkerGlobal };
const worker: WorkerGlobal = (globalRef.__clipgeniusWorker ??= {});

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function enqueueJob(params: EnqueueJobParams): string {
  const id = newId("job");
  const now = nowIso();
  run(
    `INSERT INTO processing_jobs (id, user_id, project_id, clip_id, type, status, stage, progress, attempts, max_attempts, payload, created_at)
     VALUES (?, ?, ?, ?, ?, 'queued', 'Menunggu antrean', 0, 0, ?, ?, ?)`,
    id,
    params.userId,
    params.projectId ?? null,
    params.clipId ?? null,
    params.type,
    params.maxAttempts ?? 3,
    params.payload ? JSON.stringify(params.payload) : null,
    now,
  );
  kickWorker();
  return id;
}

function claimNextJob(): ProcessingJob | null {
  const candidate = get<ProcessingJob>(
    "SELECT * FROM processing_jobs WHERE status = 'queued' ORDER BY created_at ASC LIMIT 1",
  );
  if (!candidate) return null;
  const claimed = execute(
    "UPDATE processing_jobs SET status = 'running', started_at = ?, attempts = attempts + 1, stage = ? WHERE id = ? AND status = 'queued'",
    nowIso(),
    "Memulai",
    candidate.id,
  );
  if (claimed === 0) return null;
  return get<ProcessingJob>("SELECT * FROM processing_jobs WHERE id = ?", candidate.id);
}

let lastWrite = 0;

function updateProgress(userId: string, jobId: string, percent: number, stage: string) {
  const now = Date.now();
  const rounded = Math.max(0, Math.min(100, Math.round(percent)));
  const current = get<{ progress: number; stage: string }>(
    "SELECT progress, stage FROM processing_jobs WHERE id = ?",
    jobId,
  );
  const stageChanged = current?.stage !== stage;
  if (!stageChanged && now - lastWrite < 700 && rounded < 100) return;
  lastWrite = now;
  execute(
    "UPDATE processing_jobs SET progress = ?, stage = ? WHERE id = ? AND status = 'running'",
    rounded,
    stage.slice(0, 180),
    jobId,
  );
  const job = get<ProcessingJob>(
    "SELECT id, project_id, clip_id, type, status, stage, progress, error FROM processing_jobs WHERE id = ?",
    jobId,
  );
  if (job) publishJobUpdate(userId, job);
}

async function handleFailure(job: ProcessingJob, error: Error): Promise<void> {
  const finalFailure = job.attempts >= job.max_attempts;
  const message = error.message.slice(0, 1500);
  execute(
    "UPDATE processing_jobs SET status = ?, error = ?, stage = ?, finished_at = ? WHERE id = ?",
    finalFailure ? "failed" : "queued",
    message,
    finalFailure ? "Gagal" : `Percobaan ${job.attempts} gagal, mencoba ulang`,
    finalFailure ? nowIso() : null,
    job.id,
  );
  if (finalFailure) {
    if (job.project_id) {
      execute(
        `UPDATE projects SET status = CASE WHEN ? = 'analyze' THEN 'failed' ELSE status END, updated_at = ? WHERE id = ?`,
        job.type,
        nowIso(),
        job.project_id,
      );
    }
    if (job.clip_id) {
      execute("UPDATE generated_clips SET status = 'failed', updated_at = ? WHERE id = ?", nowIso(), job.clip_id);
    }
  }
  const updated = get<ProcessingJob>("SELECT * FROM processing_jobs WHERE id = ?", job.id);
  if (updated) publishJobUpdate(updated.user_id, updated);
}

async function runLoop() {
  if (worker.running) return;
  worker.running = true;
  try {
    // Reset jobs left in "running" by a previous process.
    execute(
      "UPDATE processing_jobs SET status = 'queued', stage = 'Dilanjutkan setelah restart' WHERE status = 'running' AND started_at < ?",
      new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    );
    while (true) {
      const job = claimNextJob();
      if (!job) break;
      worker.currentJobId = job.id;
      const jobStart = Date.now();
      try {
        updateProgress(job.user_id, job.id, 1, "Memulai");
        await processJob(job, {
          progress: (percent, stage) => updateProgress(job.user_id, job.id, percent, stage),
        });
        execute(
          "UPDATE processing_jobs SET status = 'completed', progress = 100, stage = 'Selesai', finished_at = ? WHERE id = ?",
          nowIso(),
          job.id,
        );
        console.info(`[queue] ${job.type} ${job.id} completed in ${Date.now() - jobStart}ms`);
      } catch (error) {
        console.error(`[queue] ${job.type} ${job.id} failed`, error);
        await handleFailure(job, error instanceof Error ? error : new Error(String(error)));
        if (job.attempts < job.max_attempts) {
          await sleep(Math.min(15000, 1500 * job.attempts));
        }
      } finally {
        worker.currentJobId = null;
      }
      const updated = get<ProcessingJob>("SELECT * FROM processing_jobs WHERE id = ?", job.id);
      if (updated) publishJobUpdate(updated.user_id, updated);
    }
  } finally {
    worker.running = false;
  }
}

export function kickWorker(delayMs = 80): void {
  if (worker.running || worker.kickScheduled) return;
  worker.kickScheduled = true;
  setTimeout(() => {
    worker.kickScheduled = false;
    void runLoop().catch((error) => {
      console.error("[queue] worker crashed", error);
      worker.running = false;
    });
  }, delayMs);
}

export function getJob(userId: string, jobId: string): ProcessingJob | null {
  return get<ProcessingJob>(
    "SELECT * FROM processing_jobs WHERE id = ? AND user_id = ?",
    jobId,
    userId,
  );
}

export function listActiveJobs(userId: string): ProcessingJob[] {
  return all<ProcessingJob>(
    "SELECT * FROM processing_jobs WHERE user_id = ? AND status IN ('queued','running') ORDER BY created_at DESC",
    userId,
  );
}

export function countQueuedJobs(): number {
  return get<{ c: number }>("SELECT COUNT(*) as c FROM processing_jobs WHERE status = 'queued'")?.c ?? 0;
}

// Recover stale jobs when the module is first loaded by a request.
kickWorker(500);
