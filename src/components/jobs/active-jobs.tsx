"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleDashed, Loader2, XCircle } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export interface StreamJob {
  id: string;
  type: string;
  status: string;
  stage: string;
  progress: number;
  project_id?: string | null;
  clip_id?: string | null;
  error?: string | null;
}

export function ActiveJobs({
  initialJobs,
  projectId,
  className,
  showEmpty = true,
  onFinished,
}: {
  initialJobs: StreamJob[];
  projectId?: string;
  className?: string;
  showEmpty?: boolean;
  onFinished?: (job: StreamJob) => void;
}) {
  const { dict } = useI18n();
  const router = useRouter();
  const [jobs, setJobs] = useState<StreamJob[]>(initialJobs);
  const finishedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setJobs(initialJobs);
  }, [initialJobs]);

  useEffect(() => {
    const url = `/api/jobs/stream${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ""}`;
    const source = new EventSource(url);

    const merge = (incoming: StreamJob) => {
      setJobs((current) => {
        const index = current.findIndex((job) => job.id === incoming.id);
        const next = [...current];
        if (index >= 0) next[index] = { ...next[index], ...incoming };
        else next.unshift(incoming);
        return next.filter((job) => job.status === "queued" || job.status === "running").slice(0, 8);
      });
      if (
        (incoming.status === "completed" || incoming.status === "failed") &&
        !finishedRef.current.has(incoming.id)
      ) {
        finishedRef.current.add(incoming.id);
        onFinished?.(incoming);
        router.refresh();
      }
    };

    source.addEventListener("snapshot", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { jobs: StreamJob[] };
        setJobs(
          data.jobs.filter((job) => job.status === "queued" || job.status === "running").slice(0, 8),
        );
      } catch {
        // ignore malformed event
      }
    });
    source.addEventListener("job", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { job: StreamJob };
        if (data.job) merge(data.job);
      } catch {
        // ignore
      }
    });
    source.onerror = () => {
      source.close();
    };
    return () => source.close();
  }, [projectId, router, onFinished]);

  if (jobs.length === 0) {
    if (!showEmpty) return null;
    return (
      <div className={cn("flex items-center gap-2 rounded-xl border border-dashed border-border px-4 py-6 text-[12px] text-muted-foreground", className)}>
        <CircleDashed className="size-4" />
        {dict.dashboard.jobsEmpty}
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {jobs.map((job) => (
        <div key={job.id} className="rounded-xl border border-border bg-surface-1/60 p-3">
          <div className="flex items-center gap-2">
            {job.status === "completed" ? (
              <CheckCircle2 className="size-4 text-emerald-500" />
            ) : job.status === "failed" ? (
              <XCircle className="size-4 text-destructive" />
            ) : (
              <Loader2 className="size-4 animate-spin text-primary" />
            )}
            <span className="text-[12px] font-semibold">
              {dict.jobs[job.type as keyof typeof dict.jobs] ?? job.type}
            </span>
            <span className="ml-auto text-[11px] font-semibold tabular-nums text-muted-foreground">
              {Math.round(job.progress)}%
            </span>
          </div>
          <p className="mt-1 truncate text-[11px] text-muted-foreground">{job.stage}</p>
          <Progress value={job.progress} className="mt-2 h-1.5" />
          {job.error ? <p className="mt-1.5 line-clamp-2 text-[10.5px] text-destructive">{job.error}</p> : null}
        </div>
      ))}
    </div>
  );
}
