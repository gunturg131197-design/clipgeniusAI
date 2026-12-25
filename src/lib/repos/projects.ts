import { all, execute, get, jsonParse, newId, nowIso, run, transaction } from "@/lib/db";
import type {
  DetectedMoment,
  GeneratedClip,
  ProcessingJob,
  Project,
  ScoreBreakdown,
  SourceVideo,
  Speaker,
  Transcript,
  TranscriptSegment,
} from "@/lib/types";
import type { CreateProjectInput } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

export function createProject(userId: string, input: CreateProjectInput): string {
  const id = newId("prj");
  const now = nowIso();
  transaction(() => {
    run(
      `INSERT INTO projects (
        id, user_id, title, description, source_type, status, language, subtitle_language,
        aspect_ratio, target_platforms, clip_min_seconds, clip_max_seconds, clips_requested,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      userId,
      input.title,
      input.description ?? null,
      input.sourceType,
      input.language,
      input.subtitleLanguage,
      input.aspectRatio,
      JSON.stringify(input.targetPlatforms),
      input.clipMinSeconds,
      input.clipMaxSeconds,
      input.clipsRequested,
      now,
      now,
    );
    if (input.sourceType === "url" && input.sourceUrl) {
      run(
        `INSERT INTO source_videos (id, project_id, user_id, kind, source_url, status, created_at)
         VALUES (?, ?, ?, 'url', ?, 'pending', ?)`,
        newId("src"),
        id,
        userId,
        input.sourceUrl,
        now,
      );
    }
  });
  logActivity({
    userId,
    type: "project_created",
    message: `Proyek "${input.title}" dibuat`,
    projectId: id,
  });
  return id;
}

export function getProject(userId: string, projectId: string): Project | null {
  return get<Project>("SELECT * FROM projects WHERE id = ? AND user_id = ?", projectId, userId);
}

export function requireProject(userId: string, projectId: string): Project {
  const project = getProject(userId, projectId);
  if (!project) throw new Error("Proyek tidak ditemukan.");
  return project;
}

export interface ProjectListFilters {
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export function listProjects(userId: string, filters: ProjectListFilters = {}): Project[] {
  const clauses = ["user_id = ?"];
  const params: unknown[] = [userId];
  if (filters.status && filters.status !== "all") {
    clauses.push("status = ?");
    params.push(filters.status);
  }
  if (filters.search) {
    clauses.push("(title LIKE ? OR description LIKE ?)");
    const term = `%${filters.search}%`;
    params.push(term, term);
  }
  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;
  return all<Project>(
    `SELECT * FROM projects WHERE ${clauses.join(" AND ")} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset,
  );
}

export function countProjects(userId: string, status?: string): number {
  if (status && status !== "all") {
    const row = get<{ count: number }>(
      "SELECT COUNT(*) as count FROM projects WHERE user_id = ? AND status = ?",
      userId,
      status,
    );
    return row?.count ?? 0;
  }
  const row = get<{ count: number }>("SELECT COUNT(*) as count FROM projects WHERE user_id = ?", userId);
  return row?.count ?? 0;
}

export function updateProject(userId: string, projectId: string, patch: Partial<Project>): void {
  const fields: string[] = [];
  const values: unknown[] = [];
  const allowed: (keyof Project)[] = [
    "title",
    "description",
    "status",
    "language",
    "subtitle_language",
    "aspect_ratio",
    "target_platforms",
    "clip_min_seconds",
    "clip_max_seconds",
    "clips_requested",
    "thumbnail_path",
  ];
  for (const key of allowed) {
    if (patch[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(patch[key]);
    }
  }
  if (fields.length === 0) return;
  fields.push("updated_at = ?");
  values.push(nowIso(), projectId, userId);
  execute(`UPDATE projects SET ${fields.join(", ")} WHERE id = ? AND user_id = ?`, ...values);
}

export function deleteProject(userId: string, projectId: string): void {
  execute("DELETE FROM projects WHERE id = ? AND user_id = ?", projectId, userId);
  logActivity({
    userId,
    type: "project_deleted",
    message: "Proyek dihapus",
    projectId: null,
  });
}

export function getSourceVideo(projectId: string): SourceVideo | null {
  return get<SourceVideo>(
    "SELECT * FROM source_videos WHERE project_id = ? ORDER BY created_at DESC LIMIT 1",
    projectId,
  );
}

export function listSourceVideos(projectId: string): SourceVideo[] {
  return all<SourceVideo>("SELECT * FROM source_videos WHERE project_id = ?", projectId);
}

export function updateSourceVideo(id: string, patch: Partial<SourceVideo>): void {
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(patch)) {
    fields.push(`${key} = ?`);
    values.push(value);
  }
  if (fields.length === 0) return;
  values.push(id);
  execute(`UPDATE source_videos SET ${fields.join(", ")} WHERE id = ?`, ...values);
}

export function saveTranscript(params: {
  projectId: string;
  userId: string;
  language: string;
  provider: string;
  fullText: string;
  segments: TranscriptSegment[];
  wordsAvailable: boolean;
  speakers: { label: string; color: string; talk_seconds: number }[];
}): string {
  return transaction(() => {
    const id = newId("trn");
    const now = nowIso();
    run("DELETE FROM transcripts WHERE project_id = ?", params.projectId);
    run(
      `INSERT INTO transcripts (id, project_id, user_id, language, provider, full_text, segments, words_available, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      params.projectId,
      params.userId,
      params.language,
      params.provider,
      params.fullText,
      JSON.stringify(params.segments),
      params.wordsAvailable ? 1 : 0,
      now,
    );
    run("DELETE FROM speakers WHERE project_id = ?", params.projectId);
    for (const speaker of params.speakers) {
      run(
        `INSERT INTO speakers (id, transcript_id, project_id, label, color, talk_seconds, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        newId("spk"),
        id,
        params.projectId,
        speaker.label,
        speaker.color,
        speaker.talk_seconds,
        now,
      );
    }
    return id;
  });
}

export interface TranscriptBundle {
  transcript: Transcript;
  segments: TranscriptSegment[];
  speakers: Speaker[];
}

export function getTranscript(projectId: string): TranscriptBundle | null {
  const transcript = get<Transcript>(
    "SELECT * FROM transcripts WHERE project_id = ? ORDER BY created_at DESC LIMIT 1",
    projectId,
  );
  if (!transcript) return null;
  return {
    transcript,
    segments: jsonParse<TranscriptSegment[]>(transcript.segments, []),
    speakers: all<Speaker>("SELECT * FROM speakers WHERE project_id = ?", projectId),
  };
}

export function saveMoments(
  projectId: string,
  userId: string,
  moments: {
    title: string;
    startSeconds: number;
    endSeconds: number;
    durationSeconds: number;
    transcriptText: string;
    category: string;
    hook: string;
    viralityScore: number;
    scoreBreakdown: ScoreBreakdown;
    reason: string;
  }[],
): void {
  transaction(() => {
    run("DELETE FROM detected_moments WHERE project_id = ?", projectId);
    const now = nowIso();
    for (const moment of moments) {
      run(
        `INSERT INTO detected_moments (
          id, project_id, user_id, title, start_seconds, end_seconds, duration_seconds, transcript_text,
          category, hook, virality_score, score_breakdown, ai_reason, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'suggested', ?)`,
        newId("mom"),
        projectId,
        userId,
        moment.title,
        moment.startSeconds,
        moment.endSeconds,
        moment.durationSeconds,
        moment.transcriptText,
        moment.category,
        moment.hook,
        moment.viralityScore,
        JSON.stringify(moment.scoreBreakdown),
        moment.reason,
        now,
      );
    }
  });
}

export function listMoments(projectId: string): DetectedMoment[] {
  return all<DetectedMoment>(
    "SELECT * FROM detected_moments WHERE project_id = ? ORDER BY virality_score DESC",
    projectId,
  );
}

export function updateMomentStatus(
  userId: string,
  momentId: string,
  status: "suggested" | "selected" | "rejected",
): void {
  execute(
    "UPDATE detected_moments SET status = ? WHERE id = ? AND user_id = ?",
    status,
    momentId,
    userId,
  );
}

export function listProjectClips(projectId: string): GeneratedClip[] {
  return all<GeneratedClip>(
    "SELECT * FROM generated_clips WHERE project_id = ? ORDER BY created_at DESC",
    projectId,
  );
}

export function listProjectJobs(projectId: string): ProcessingJob[] {
  return all<ProcessingJob>(
    "SELECT * FROM processing_jobs WHERE project_id = ? ORDER BY created_at DESC LIMIT 20",
    projectId,
  );
}

export function projectStats(projectId: string) {
  const clips = get<{ count: number }>(
    "SELECT COUNT(*) as count FROM generated_clips WHERE project_id = ?",
    projectId,
  );
  const ready = get<{ count: number }>(
    "SELECT COUNT(*) as count FROM generated_clips WHERE project_id = ? AND status = 'ready'",
    projectId,
  );
  const moments = get<{ count: number }>(
    "SELECT COUNT(*) as count FROM detected_moments WHERE project_id = ?",
    projectId,
  );
  return {
    clips: clips?.count ?? 0,
    readyClips: ready?.count ?? 0,
    moments: moments?.count ?? 0,
  };
}

export function refreshProjectStatus(projectId: string): void {
  const job = get<{ status: string }>(
    "SELECT status FROM processing_jobs WHERE project_id = ? AND type = 'analyze' ORDER BY created_at DESC LIMIT 1",
    projectId,
  );
  if (!job) return;
  const status =
    job.status === "running" || job.status === "queued"
      ? "analyzing"
      : job.status === "failed"
        ? "failed"
        : "ready";
  execute("UPDATE projects SET status = ?, updated_at = ? WHERE id = ?", status, nowIso(), projectId);
}

export function setProjectThumbnail(projectId: string, path: string): void {
  execute("UPDATE projects SET thumbnail_path = ?, updated_at = ? WHERE id = ?", path, nowIso(), projectId);
}

export function recentProjectSummaries(userId: string, limit = 5) {
  return all<Project & { clip_count: number; moment_count: number }>(
    `SELECT p.*,
       (SELECT COUNT(*) FROM generated_clips c WHERE c.project_id = p.id) AS clip_count,
       (SELECT COUNT(*) FROM detected_moments m WHERE m.project_id = p.id) AS moment_count
     FROM projects p
     WHERE p.user_id = ?
     ORDER BY p.created_at DESC
     LIMIT ?`,
    userId,
    limit,
  );
}
