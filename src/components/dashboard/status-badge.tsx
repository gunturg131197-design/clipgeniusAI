"use client";

import { useI18n } from "@/components/providers/i18n-provider";
import { Badge } from "@/components/ui/badge";
import type { ClipStatus, JobStatus, MomentStatus, ProjectStatus } from "@/lib/types";

export function ProjectStatusBadge({ status }: { status: ProjectStatus | string }) {
  const { dict } = useI18n();
  const map: Record<string, { label: string; variant: "outline" | "warning" | "success" | "destructive" | "blue" }> = {
    draft: { label: dict.common.draft, variant: "outline" },
    uploading: { label: dict.common.uploading, variant: "blue" },
    queued: { label: dict.jobs.queued, variant: "warning" },
    analyzing: { label: dict.jobs.running, variant: "blue" },
    ready: { label: dict.common.ready, variant: "success" },
    failed: { label: dict.common.failed, variant: "destructive" },
  };
  const item = map[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function ClipStatusBadge({ status }: { status: ClipStatus | string }) {
  const { dict } = useI18n();
  const map: Record<string, { label: string; variant: "outline" | "warning" | "success" | "destructive" }> = {
    draft: { label: dict.clips.draftBadge, variant: "outline" },
    rendering: { label: dict.clips.rendering, variant: "warning" },
    ready: { label: dict.common.ready, variant: "success" },
    failed: { label: dict.common.failed, variant: "destructive" },
  };
  const item = map[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function JobStatusBadge({ status }: { status: JobStatus | string }) {
  const { dict } = useI18n();
  const map: Record<string, { label: string; variant: "outline" | "warning" | "success" | "destructive" | "blue" }> = {
    queued: { label: dict.jobs.queued, variant: "outline" },
    running: { label: dict.jobs.running, variant: "blue" },
    completed: { label: dict.jobs.completed, variant: "success" },
    failed: { label: dict.jobs.failed, variant: "destructive" },
    canceled: { label: dict.jobs.canceled, variant: "outline" },
  };
  const item = map[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function MomentStatusBadge({ status }: { status: MomentStatus | string }) {
  const { dict } = useI18n();
  if (status === "selected") return <Badge variant="success">{dict.projects.selected}</Badge>;
  if (status === "rejected") return <Badge variant="outline">{dict.common.no}</Badge>;
  return <Badge variant="violet">{dict.common.new}</Badge>;
}
