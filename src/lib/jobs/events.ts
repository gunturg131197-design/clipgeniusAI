type Listener = (event: Record<string, unknown>) => void;

interface EventBusGlobal {
  listeners?: Map<string, Set<Listener>>;
}

const globalRef = globalThis as typeof globalThis & { __clipgeniusEvents?: EventBusGlobal };
const holder: EventBusGlobal = (globalRef.__clipgeniusEvents ??= {});
const listeners: Map<string, Set<Listener>> = (holder.listeners ??= new Map());

export function subscribeToUser(userId: string, listener: Listener): () => void {
  let set = listeners.get(userId);
  if (!set) {
    set = new Set();
    listeners.set(userId, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) listeners.delete(userId);
  };
}

export function publishToUser(userId: string, event: Record<string, unknown>): void {
  const set = listeners.get(userId);
  if (!set) return;
  for (const listener of set) {
    try {
      listener(event);
    } catch {
      // ignore broken listeners
    }
  }
}

export function publishJobUpdate(userId: string, job: {
  id: string;
  project_id: string | null;
  clip_id: string | null;
  type: string;
  status: string;
  stage: string;
  progress: number;
  error?: string | null;
}): void {
  publishToUser(userId, {
    type: "job",
    at: new Date().toISOString(),
    job: {
      id: job.id,
      projectId: job.project_id,
      clipId: job.clip_id,
      kind: job.type,
      status: job.status,
      stage: job.stage,
      progress: job.progress,
      error: job.error ?? null,
    },
  });
}
