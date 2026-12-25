import { all, nowIso } from "@/lib/db";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import {
  deleteClip,
  getClipBundle,
  updateClip,
} from "@/lib/repos/clips";
import { getSourceVideo, getTranscript } from "@/lib/repos/projects";
import { deleteStorage } from "@/lib/storage";
import { resolveSubtitleSettings } from "@/lib/media/subtitles";
import { subtitleSettingsSchema, updateClipSchema } from "@/lib/validation";
import type { GeneratedClip, ProcessingJob, SubtitleSettings } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const bundle = getClipBundle(result.auth.user.id, id);
    if (!bundle) return jsonError("Klip tidak ditemukan.", "NOT_FOUND", 404);
    const source = getSourceVideo(bundle.project.id);
    const transcript = getTranscript(bundle.project.id);
    const jobs = all<ProcessingJob>(
      "SELECT * FROM processing_jobs WHERE clip_id = ? OR project_id = ? ORDER BY created_at DESC LIMIT 10",
      id,
      bundle.project.id,
    );
    return jsonOk({
      ...bundle,
      sourceVideo: source,
      transcript: transcript
        ? { segments: transcript.segments, language: transcript.transcript.language, provider: transcript.transcript.provider }
        : null,
      jobs,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const bundle = getClipBundle(result.auth.user.id, id);
    if (!bundle) return jsonError("Klip tidak ditemukan.", "NOT_FOUND", 404);

    const body = await readJson(request);
    const input = updateClipSchema.parse(body);
    const source = getSourceVideo(bundle.project.id);

    if (
      input.startSeconds !== undefined &&
      input.endSeconds !== undefined &&
      input.endSeconds <= input.startSeconds + 2
    ) {
      return jsonError("Durasi klip minimal 3 detik.", "INVALID_RANGE", 422);
    }

    let subtitleSettings: string | undefined;
    if (input.subtitleSettings) {
      const parsed = subtitleSettingsSchema.partial().parse(input.subtitleSettings);
      const merged: SubtitleSettings = resolveSubtitleSettings(
        parsed.preset ?? bundle.subtitleSettings.preset,
        { ...bundle.subtitleSettings, ...parsed },
      );
      subtitleSettings = JSON.stringify(merged);
    }

    const patch: Parameters<typeof updateClip>[2] = {
      title: input.title,
      start_seconds: input.startSeconds,
      end_seconds: input.endSeconds,
      aspect_ratio: input.aspectRatio,
      subtitle_settings: subtitleSettings,
      caption_text: input.captionText,
      status:
        input.subtitleSettings || input.startSeconds !== undefined || input.endSeconds !== undefined || input.aspectRatio
          ? "draft"
          : undefined,
    };
    if (source && input.endSeconds !== undefined) {
      patch.end_seconds = Math.min(input.endSeconds, source.duration_seconds || input.endSeconds);
    }
    if (input.startSeconds !== undefined && input.endSeconds === undefined) {
      patch.end_seconds = Math.max(input.startSeconds + 2, bundle.clip.end_seconds);
    }

    updateClip(result.auth.user.id, id, patch);
    const updated = getClipBundle(result.auth.user.id, id);
    return jsonOk({ clip: updated?.clip, subtitleSettings: updated?.subtitleSettings });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const deleted: GeneratedClip | null = deleteClip(result.auth.user.id, id);
    if (!deleted) return jsonError("Klip tidak ditemukan.", "NOT_FOUND", 404);
    if (deleted.storage_path) await deleteStorage(deleted.storage_path);
    if (deleted.thumbnail_path) await deleteStorage(deleted.thumbnail_path);
    return jsonOk({ deleted: true, at: nowIso() });
  } catch (error) {
    return handleRouteError(error);
  }
}
