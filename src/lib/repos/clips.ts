import { all, execute, get, jsonParse, newId, nowIso, run, transaction } from "@/lib/db";
import type {
  BrandTemplate,
  CaptionKind,
  ClipCaption,
  DetectedMoment,
  GeneratedClip,
  Project,
  SocialPost,
  SubtitleSettings,
} from "@/lib/types";
import { DEFAULT_SUBTITLE_SETTINGS, resolveSubtitleSettings } from "@/lib/media/subtitles";

export interface ClipListFilters {
  status?: string;
  projectId?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export function listClips(userId: string, filters: ClipListFilters = {}): GeneratedClip[] {
  const clauses = ["c.user_id = ?"];
  const params: unknown[] = [userId];
  if (filters.status && filters.status !== "all") {
    clauses.push("c.status = ?");
    params.push(filters.status);
  }
  if (filters.projectId) {
    clauses.push("c.project_id = ?");
    params.push(filters.projectId);
  }
  if (filters.search) {
    clauses.push("(c.title LIKE ? OR c.caption_text LIKE ?)");
    const term = `%${filters.search}%`;
    params.push(term, term);
  }
  return all<GeneratedClip>(
    `SELECT c.* FROM generated_clips c WHERE ${clauses.join(" AND ")} ORDER BY c.created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    filters.limit ?? 50,
    filters.offset ?? 0,
  );
}

export function countClips(userId: string): number {
  const row = get<{ count: number }>(
    "SELECT COUNT(*) as count FROM generated_clips WHERE user_id = ?",
    userId,
  );
  return row?.count ?? 0;
}

export function getClip(userId: string, clipId: string): GeneratedClip | null {
  return get<GeneratedClip>(
    "SELECT * FROM generated_clips WHERE id = ? AND user_id = ?",
    clipId,
    userId,
  );
}

export interface ClipBundle {
  clip: GeneratedClip;
  project: Project;
  moment: DetectedMoment | null;
  captions: ClipCaption[];
  subtitleSettings: SubtitleSettings;
}

export function getClipBundle(userId: string, clipId: string): ClipBundle | null {
  const clip = getClip(userId, clipId);
  if (!clip) return null;
  const project = get<Project>("SELECT * FROM projects WHERE id = ?", clip.project_id);
  if (!project) return null;
  const moment = clip.moment_id
    ? get<DetectedMoment>("SELECT * FROM detected_moments WHERE id = ?", clip.moment_id)
    : null;
  const settings = jsonParse<Partial<SubtitleSettings>>(clip.subtitle_settings, {});
  return {
    clip,
    project,
    moment,
    captions: all<ClipCaption>(
      "SELECT * FROM clip_captions WHERE clip_id = ? ORDER BY created_at DESC",
      clipId,
    ),
    subtitleSettings: resolveSubtitleSettings(
      settings.preset || "modern",
      settings as Partial<SubtitleSettings>,
    ),
  };
}

export function defaultSubtitleSettings(userId: string): SubtitleSettings {
  const template = get<BrandTemplate>(
    "SELECT * FROM brand_templates WHERE user_id = ? AND is_default = 1 ORDER BY created_at DESC LIMIT 1",
    userId,
  );
  if (!template) return DEFAULT_SUBTITLE_SETTINGS;
  const override = template.subtitle_settings
    ? jsonParse<Partial<SubtitleSettings>>(template.subtitle_settings, {})
    : undefined;
  const settings = resolveSubtitleSettings(template.subtitle_preset, override);
  if (template.primary_color) settings.primaryColor = template.primary_color;
  if (template.font_family) settings.font = template.font_family;
  return settings;
}

export function createClipFromMoment(
  userId: string,
  momentId: string,
  overrides: { aspectRatio?: GeneratedClip["aspect_ratio"]; title?: string } = {},
): string {
  return transaction(() => {
    const moment = get<DetectedMoment>(
      "SELECT * FROM detected_moments WHERE id = ? AND user_id = ?",
      momentId,
      userId,
    );
    if (!moment) throw new Error("Momen tidak ditemukan.");
    const project = get<Project>("SELECT * FROM projects WHERE id = ?", moment.project_id);
    if (!project) throw new Error("Proyek tidak ditemukan.");
    const existing = get<{ id: string }>(
      "SELECT id FROM generated_clips WHERE moment_id = ? AND user_id = ?",
      momentId,
      userId,
    );
    if (existing) return existing.id;
    const id = newId("clp");
    const now = nowIso();
    const settings = defaultSubtitleSettings(userId);
    run(
      `INSERT INTO generated_clips (
        id, project_id, moment_id, user_id, title, start_seconds, end_seconds, duration_seconds,
        aspect_ratio, status, storage_path, thumbnail_path, subtitle_settings, caption_text, virality_score, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', NULL, NULL, ?, NULL, ?, ?, ?)`,
      id,
      project.id,
      momentId,
      userId,
      overrides.title ?? moment.title,
      moment.start_seconds,
      moment.end_seconds,
      moment.duration_seconds,
      overrides.aspectRatio ?? project.aspect_ratio,
      JSON.stringify(settings),
      moment.virality_score,
      now,
      now,
    );
    run("UPDATE detected_moments SET status = 'selected' WHERE id = ?", momentId);
    return id;
  });
}

export function createManualClip(params: {
  userId: string;
  projectId: string;
  title: string;
  start: number;
  end: number;
  aspect: GeneratedClip["aspect_ratio"];
}): string {
  const id = newId("clp");
  const now = nowIso();
  const settings = defaultSubtitleSettings(params.userId);
  run(
    `INSERT INTO generated_clips (
      id, project_id, moment_id, user_id, title, start_seconds, end_seconds, duration_seconds,
      aspect_ratio, status, subtitle_settings, virality_score, created_at, updated_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'draft', ?, 0, ?, ?)`,
    id,
    params.projectId,
    params.userId,
    params.title,
    params.start,
    params.end,
    Math.max(0.5, params.end - params.start),
    params.aspect,
    JSON.stringify(settings),
    now,
    now,
  );
  return id;
}

export function updateClip(
  userId: string,
  clipId: string,
  patch: {
    title?: string;
    start_seconds?: number;
    end_seconds?: number;
    aspect_ratio?: string;
    subtitle_settings?: string;
    status?: string;
    storage_path?: string | null;
    thumbnail_path?: string | null;
    caption_text?: string;
    virality_score?: number;
  },
): void {
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(value);
    }
  }
  if (fields.length === 0) return;
  if (patch.start_seconds !== undefined && patch.end_seconds !== undefined) {
    fields.push("duration_seconds = ?");
    values.push(Math.max(0.5, patch.end_seconds - patch.start_seconds));
  } else {
    fields.push(
      "duration_seconds = MAX(0.5, end_seconds - COALESCE(?, start_seconds))",
    );
    values.push(patch.start_seconds ?? null);
  }
  fields.push("updated_at = ?");
  values.push(nowIso(), clipId, userId);
  execute(
    `UPDATE generated_clips SET ${fields.join(", ")} WHERE id = ? AND user_id = ?`,
    ...values,
  );
}

export function deleteClip(userId: string, clipId: string): GeneratedClip | null {
  const clip = getClip(userId, clipId);
  if (!clip) return null;
  execute("DELETE FROM generated_clips WHERE id = ? AND user_id = ?", clipId, userId);
  return clip;
}

export function listCaptions(clipId: string): ClipCaption[] {
  return all<ClipCaption>(
    "SELECT * FROM clip_captions WHERE clip_id = ? ORDER BY created_at DESC",
    clipId,
  );
}

export function listCaptionsForUser(userId: string, limit = 400) {
  return all<
    ClipCaption & { clip_title: string; thumbnail_path: string | null; project_id: string }
  >(
    `SELECT cap.*, c.title AS clip_title, c.thumbnail_path, c.project_id
     FROM clip_captions cap JOIN generated_clips c ON c.id = cap.clip_id
     WHERE cap.user_id = ? ORDER BY cap.created_at DESC LIMIT ?`,
    userId,
    limit,
  );
}

export function listSocialPostDetails(userId: string) {
  return all<
    SocialPost & { clip_title: string; thumbnail_path: string | null; project_id: string }
  >(
    `SELECT s.*, c.title AS clip_title, c.thumbnail_path, c.project_id
     FROM social_posts s JOIN generated_clips c ON c.id = s.clip_id
     WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 100`,
    userId,
  );
}

export function upsertCaption(params: {
  clipId: string;
  userId: string;
  kind: CaptionKind;
  content: string;
  language: string;
  provider: string;
  brandVoiceUsed: boolean;
}): void {
  execute(
    "DELETE FROM clip_captions WHERE clip_id = ? AND kind = ? AND user_id = ?",
    params.clipId,
    params.kind,
    params.userId,
  );
  run(
    `INSERT INTO clip_captions (id, clip_id, user_id, kind, content, language, provider, brand_voice_used, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    newId("cap"),
    params.clipId,
    params.userId,
    params.kind,
    params.content.slice(0, 5000),
    params.language,
    params.provider,
    params.brandVoiceUsed ? 1 : 0,
    nowIso(),
  );
}

export function listSocialPosts(userId: string, limit = 100): SocialPost[] {
  return all<SocialPost>(
    "SELECT * FROM social_posts WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
    userId,
    limit,
  );
}

export function createSocialPost(params: {
  userId: string;
  clipId: string;
  platform: string;
  caption: string;
  hashtags?: string;
  status: "draft" | "scheduled" | "published";
  scheduledFor?: string;
}): string {
  const id = newId("post");
  run(
    `INSERT INTO social_posts (id, clip_id, user_id, platform, caption, hashtags, status, scheduled_for, published_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    params.clipId,
    params.userId,
    params.platform,
    params.caption.slice(0, 5000),
    params.hashtags ?? null,
    params.status,
    params.scheduledFor ?? null,
    params.status === "published" ? nowIso() : null,
    nowIso(),
  );
  return id;
}

export function updateSocialPostStatus(
  userId: string,
  postId: string,
  status: "draft" | "scheduled" | "published",
): void {
  execute(
    "UPDATE social_posts SET status = ?, published_at = ? WHERE id = ? AND user_id = ?",
    status,
    status === "published" ? nowIso() : null,
    postId,
    userId,
  );
}

export function deleteSocialPost(userId: string, postId: string): void {
  execute("DELETE FROM social_posts WHERE id = ? AND user_id = ?", postId, userId);
}
