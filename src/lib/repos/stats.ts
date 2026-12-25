import { all, get } from "@/lib/db";
import type { GeneratedClip, ProcessingJob, Project } from "@/lib/types";

export interface DashboardStats {
  totalProjects: number;
  totalVideos: number;
  totalClips: number;
  readyClips: number;
  minutesProcessed: number;
  avgVirality: number;
  activeJobs: ProcessingJob[];
  recentProjects: (Project & { clip_count: number; moment_count: number })[];
  recentClips: (GeneratedClip & { project_title: string })[];
  activitySeries: { date: string; projects: number; clips: number }[];
}

export function getDashboardStats(userId: string): DashboardStats {
  const totalProjects = get<{ c: number }>(
    "SELECT COUNT(*) as c FROM projects WHERE user_id = ?",
    userId,
  )?.c ?? 0;
  const totalVideos = get<{ c: number }>(
    "SELECT COUNT(*) as c FROM projects WHERE user_id = ? AND status IN ('ready','analyzing','queued')",
    userId,
  )?.c ?? 0;
  const totalClips =
    get<{ c: number }>("SELECT COUNT(*) as c FROM generated_clips WHERE user_id = ?", userId)?.c ?? 0;
  const readyClips =
    get<{ c: number }>(
      "SELECT COUNT(*) as c FROM generated_clips WHERE user_id = ? AND status = 'ready'",
      userId,
    )?.c ?? 0;
  const minutes =
    get<{ s: number }>(
      "SELECT COALESCE(SUM(duration_seconds), 0) as s FROM source_videos WHERE user_id = ?",
      userId,
    )?.s ?? 0;
  const avg =
    get<{ a: number }>(
      "SELECT COALESCE(AVG(virality_score), 0) as a FROM detected_moments WHERE user_id = ?",
      userId,
    )?.a ?? 0;

  const activeJobs = all<ProcessingJob>(
    "SELECT * FROM processing_jobs WHERE user_id = ? AND status IN ('queued','running') ORDER BY created_at DESC LIMIT 5",
    userId,
  );
  const recentProjects = all<Project & { clip_count: number; moment_count: number }>(
    `SELECT p.*,
      (SELECT COUNT(*) FROM generated_clips c WHERE c.project_id = p.id) AS clip_count,
      (SELECT COUNT(*) FROM detected_moments m WHERE m.project_id = p.id) AS moment_count
     FROM projects p WHERE p.user_id = ? ORDER BY p.created_at DESC LIMIT 5`,
    userId,
  );
  const recentClips = all<GeneratedClip & { project_title: string }>(
    `SELECT c.*, p.title AS project_title FROM generated_clips c
     JOIN projects p ON p.id = c.project_id
     WHERE c.user_id = ? ORDER BY c.created_at DESC LIMIT 6`,
    userId,
  );

  const days = 14;
  const series: { date: string; projects: number; clips: number }[] = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  const projectRows = all<{ day: string; c: number }>(
    `SELECT substr(created_at, 1, 10) as day, COUNT(*) as c FROM projects
     WHERE user_id = ? AND created_at >= ? GROUP BY day`,
    userId,
    start.toISOString(),
  );
  const clipRows = all<{ day: string; c: number }>(
    `SELECT substr(created_at, 1, 10) as day, COUNT(*) as c FROM generated_clips
     WHERE user_id = ? AND created_at >= ? GROUP BY day`,
    userId,
    start.toISOString(),
  );
  const projectMap = new Map(projectRows.map((r) => [r.day, r.c]));
  const clipMap = new Map(clipRows.map((r) => [r.day, r.c]));
  for (let i = 0; i < days; i += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const key = date.toISOString().slice(0, 10);
    series.push({ date: key, projects: projectMap.get(key) ?? 0, clips: clipMap.get(key) ?? 0 });
  }

  return {
    totalProjects,
    totalVideos,
    totalClips,
    readyClips,
    minutesProcessed: Math.round(minutes / 60),
    avgVirality: Math.round(avg),
    activeJobs,
    recentProjects,
    recentClips,
    activitySeries: series,
  };
}
