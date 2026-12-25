import path from "node:path";
import fs from "node:fs";
import { appConfig } from "@/lib/config";
import { execute, get, nowIso, run } from "@/lib/db";
import { handleRouteError, jsonError, jsonOk } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { getProject, getSourceVideo, updateProject } from "@/lib/repos/projects";
import { buildStorageKey, deleteStorage, absoluteStoragePath } from "@/lib/storage";
import { createThumbnail, probeMedia } from "@/lib/media/ffmpeg";
import { logActivity } from "@/lib/activity";
import { newId } from "@/lib/db";
import type { SourceVideo } from "@/lib/types";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let storageKey: string | null = null;
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { auth } = result;
    const { id } = await params;
    const project = getProject(auth.user.id, id);
    if (!project) return jsonError("Proyek tidak ditemukan.", "NOT_FOUND", 404);

    const limit = rateLimit(`upload:${auth.user.id}`, 30, 60 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Terlalu banyak unggahan. Coba lagi nanti.", "RATE_LIMITED", 429);
    }

    const existingClips = get<{ c: number }>(
      "SELECT COUNT(*) as c FROM generated_clips WHERE project_id = ?",
      id,
    )?.c ?? 0;
    if (existingClips > 0) {
      return jsonError(
        "Proyek ini sudah memiliki klip. Buat proyek baru untuk mengunggah video lain.",
        "PROJECT_LOCKED",
        409,
      );
    }

    const rawName = decodeURIComponent(request.headers.get("x-file-name") || "video.mp4");
    const ext = path.extname(rawName).toLowerCase();
    if (!(appConfig.limits.allowedExtensions as readonly string[]).includes(ext)) {
      return jsonError("Format file tidak didukung. Gunakan MP4, MOV, atau WEBM.", "INVALID_TYPE", 415);
    }
    const mime = (request.headers.get("content-type") || "video/mp4").toLowerCase();
    if (mime.startsWith("image/") || mime.startsWith("text/")) {
      return jsonError("File yang diunggah bukan video.", "INVALID_TYPE", 415);
    }
    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (declaredLength > appConfig.limits.maxUploadBytes) {
      return jsonError(
        `Ukuran file melebihi batas ${Math.round(appConfig.limits.maxUploadBytes / 1024 / 1024)} MB.`,
        "FILE_TOO_LARGE",
        413,
      );
    }
    if (!request.body) return jsonError("Body unggahan kosong.", "EMPTY_BODY", 400);

    storageKey = buildStorageKey("uploads", auth.user.id, `${id}-${rawName}`);
    const absolutePath = absoluteStoragePath(storageKey);

    let bytes = 0;
    try {
      bytes = await (await import("@/lib/storage")).saveUploadStream(
        storageKey,
        request.body,
        appConfig.limits.maxUploadBytes,
      );
    } catch (error) {
      await deleteStorage(storageKey);
      throw error;
    }

    if (bytes < 1024) {
      await deleteStorage(storageKey);
      return jsonError("File terlalu kecil atau rusak.", "INVALID_FILE", 422);
    }

    let info;
    try {
      info = await probeMedia(absolutePath);
    } catch (error) {
      await deleteStorage(storageKey);
      return jsonError(
        error instanceof Error ? error.message : "File video tidak dapat dibaca.",
        "INVALID_VIDEO",
        422,
      );
    }

    if (!Number.isFinite(info.duration) || info.duration < 3) {
      await deleteStorage(storageKey);
      return jsonError("Durasi video terlalu pendek (minimal 3 detik).", "VIDEO_TOO_SHORT", 422);
    }

    const previous = getSourceVideo(id);
    const sourceId = newId("src");
    run("DELETE FROM source_videos WHERE project_id = ?", id);
    run("DELETE FROM transcripts WHERE project_id = ?", id);
    run("DELETE FROM speakers WHERE project_id = ?", id);
    run("DELETE FROM detected_moments WHERE project_id = ?", id);
    run(
      `INSERT INTO source_videos (
        id, project_id, user_id, kind, original_name, mime_type, size_bytes, storage_path,
        source_url, duration_seconds, width, height, fps, has_audio, status, error, created_at
      ) VALUES (?, ?, ?, 'upload', ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, 'ready', NULL, ?)`,
      sourceId,
      id,
      auth.user.id,
      rawName,
      mime,
      bytes,
      storageKey,
      info.duration,
      info.width,
      info.height,
      info.fps,
      info.hasAudio ? 1 : 0,
      nowIso(),
    );
    if (previous?.storage_path) await deleteStorage(previous.storage_path);

    const thumbRelative = `thumbs/${auth.user.id}/${id}.jpg`;
    try {
      await createThumbnail(
        absolutePath,
        absoluteStoragePath(thumbRelative),
        Math.min(Math.max(1, info.duration * 0.1), 20),
      );
      updateProject(auth.user.id, id, { thumbnail_path: thumbRelative, status: "draft" });
    } catch {
      updateProject(auth.user.id, id, { status: "draft" });
    }

    execute("UPDATE projects SET updated_at = ? WHERE id = ?", nowIso(), id);
    logActivity({
      userId: auth.user.id,
      type: "video_uploaded",
      message: `Video "${rawName}" diunggah ke proyek`,
      projectId: id,
      metadata: { bytes, duration: info.duration },
    });

    const source: SourceVideo = {
      id: sourceId,
      project_id: id,
      user_id: auth.user.id,
      kind: "upload",
      original_name: rawName,
      mime_type: mime,
      size_bytes: bytes,
      storage_path: storageKey,
      source_url: null,
      duration_seconds: info.duration,
      width: info.width,
      height: info.height,
      fps: info.fps,
      has_audio: info.hasAudio ? 1 : 0,
      status: "ready",
      error: null,
      created_at: nowIso(),
    };

    if (fs.existsSync(absolutePath)) {
      // Ensure the file is fully flushed to disk before responding.
      await fs.promises.stat(absolutePath);
    }

    return jsonOk({ source, thumbnailUrl: `/api/media/${thumbRelative}` }, { status: 201 });
  } catch (error) {
    if (storageKey) await deleteStorage(storageKey);
    return handleRouteError(error);
  }
}
