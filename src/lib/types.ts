// Shared domain types for ClipGenius AI (personal edition).

export type Locale = "id" | "en";
export type AspectRatio = "9:16" | "1:1" | "16:9";

export type ProjectStatus = "draft" | "uploading" | "queued" | "analyzing" | "ready" | "failed";
export type JobType = "analyze" | "render" | "captions";
export type JobStatus = "queued" | "running" | "completed" | "failed" | "canceled";
export type MomentStatus = "suggested" | "selected" | "rejected";
export type ClipStatus = "draft" | "rendering" | "ready" | "failed";

export interface User {
  id: string;
  email: string;
  password_hash?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  locale: Locale;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  source_type: "upload" | "url";
  status: ProjectStatus;
  language: string;
  subtitle_language: string;
  aspect_ratio: AspectRatio;
  target_platforms: string;
  clip_min_seconds: number;
  clip_max_seconds: number;
  clips_requested: number;
  thumbnail_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface SourceVideo {
  id: string;
  project_id: string;
  user_id: string;
  kind: "upload" | "url";
  original_name: string | null;
  mime_type: string | null;
  size_bytes: number;
  storage_path: string | null;
  source_url: string | null;
  duration_seconds: number;
  width: number;
  height: number;
  fps: number;
  has_audio: number;
  status: "pending" | "ready" | "error";
  error: string | null;
  created_at: string;
}

export interface TranscriptSegment {
  id: number;
  start: number;
  end: number;
  text: string;
  speaker?: string;
  words?: { word: string; start: number; end: number }[];
}

export interface Transcript {
  id: string;
  project_id: string;
  user_id: string;
  language: string;
  provider: string;
  full_text: string;
  segments: string;
  words_available: number;
  created_at: string;
}

export interface Speaker {
  id: string;
  transcript_id: string;
  project_id: string;
  label: string;
  color: string;
  talk_seconds: number;
  created_at: string;
}

export interface ScoreBreakdown {
  hook: number;
  retention: number;
  storytelling: number;
  emotion: number;
  information: number;
  relevance: number;
}

export interface DetectedMoment {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  start_seconds: number;
  end_seconds: number;
  duration_seconds: number;
  transcript_text: string;
  category: string;
  hook: string;
  virality_score: number;
  score_breakdown: string;
  ai_reason: string;
  status: MomentStatus;
  created_at: string;
}

export interface SubtitleSettings {
  preset: string;
  font: string;
  fontSize: number;
  primaryColor: string;
  highlightColor: string;
  outlineColor: string;
  position: "top" | "middle" | "bottom";
  bold: boolean;
  uppercase: boolean;
  animation: "none" | "fade" | "pop" | "karaoke";
  background: boolean;
  maxWordsPerLine: number;
  overrides?: Record<string, string>;
}

export interface GeneratedClip {
  id: string;
  project_id: string;
  moment_id: string | null;
  user_id: string;
  title: string;
  start_seconds: number;
  end_seconds: number;
  duration_seconds: number;
  aspect_ratio: AspectRatio;
  status: ClipStatus;
  storage_path: string | null;
  thumbnail_path: string | null;
  subtitle_settings: string;
  caption_text: string | null;
  virality_score: number;
  created_at: string;
  updated_at: string;
}

export type CaptionKind =
  | "instagram"
  | "tiktok"
  | "youtube_title"
  | "youtube_description"
  | "linkedin"
  | "x_thread"
  | "summary"
  | "quote"
  | "hashtags";

export interface ClipCaption {
  id: string;
  clip_id: string;
  user_id: string;
  kind: CaptionKind;
  content: string;
  language: string;
  provider: string;
  brand_voice_used: number;
  created_at: string;
}

export interface SocialPost {
  id: string;
  clip_id: string;
  user_id: string;
  platform: string;
  caption: string;
  hashtags: string | null;
  status: "draft" | "scheduled" | "published";
  scheduled_for: string | null;
  published_at: string | null;
  created_at: string;
}

export interface BrandTemplate {
  id: string;
  user_id: string;
  name: string;
  logo_path: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  font_family: string;
  subtitle_preset: string;
  subtitle_settings: string | null;
  intro_path: string | null;
  outro_path: string | null;
  brand_voice_sample: string | null;
  is_default: number;
  created_at: string;
  updated_at: string;
}

export interface ProcessingJob {
  id: string;
  user_id: string;
  project_id: string | null;
  clip_id: string | null;
  type: JobType;
  status: JobStatus;
  stage: string;
  progress: number;
  attempts: number;
  max_attempts: number;
  payload: string | null;
  result: string | null;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface ActivityEntry {
  id: string;
  user_id: string;
  type: string;
  message: string;
  project_id: string | null;
  metadata: string | null;
  created_at: string;
}

export interface SessionInfo {
  id: string;
  user_agent: string | null;
  ip: string | null;
  created_at: string;
  last_seen_at: string;
  current: boolean;
}
