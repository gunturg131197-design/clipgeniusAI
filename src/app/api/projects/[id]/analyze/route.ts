import { get } from "@/lib/db";
import { handleRouteError, jsonError, jsonOk } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { getProject, getSourceVideo, updateProject, updateSourceVideo } from "@/lib/repos/projects";
import { enqueueJob } from "@/lib/jobs/queue";
import { isPlatformUrl, isYtDlpAvailable } from "@/lib/media/ytdlp";
import type { ProcessingJob } from "@/lib/types";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { auth } = result;
    const { id } = await params;
    const project = getProject(auth.user.id, id);
    if (!project) return jsonError("Proyek tidak ditemukan.", "NOT_FOUND", 404);

    const limit = rateLimit(`analyze:${auth.user.id}`, 30, 60 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Terlalu banyak permintaan analisis. Coba lagi nanti.", "RATE_LIMITED", 429);
    }

    const source = getSourceVideo(id);
    if (!source) return jsonError("Unggah video terlebih dahulu.", "NO_SOURCE", 400);
    if (source.status === "error") {
      if (source.kind === "upload") {
        return jsonError(source.error || "Video sumber tidak valid.", "INVALID_SOURCE", 400);
      }
      // Allow retrying a URL source after installing yt-dlp or fixing the link.
      updateSourceVideo(source.id, { status: "pending", error: null });
    }

    if (source.kind === "url" && source.source_url && isPlatformUrl(source.source_url)) {
      const ytDlpReady = await isYtDlpAvailable();
      if (!ytDlpReady) {
        const message =
          "Tautan platform (YouTube/TikTok/Instagram) memerlukan yt-dlp di server. Pasang yt-dlp (mis. taruh di folder bin/ atau set YTDLP_PATH), lalu jalankan analisis lagi. Alternatif: unggah file video langsung.";
        updateSourceVideo(source.id, { status: "error", error: message });
        updateProject(auth.user.id, id, { status: "failed" });
        return jsonError(message, "YTDLP_REQUIRED", 400);
      }
    }

    const active = get<ProcessingJob>(
      "SELECT * FROM processing_jobs WHERE project_id = ? AND type = 'analyze' AND status IN ('queued','running') LIMIT 1",
      id,
    );
    if (active) {
      return jsonError("Analisis untuk proyek ini sedang berjalan.", "JOB_ACTIVE", 409, {
        jobId: active.id,
      });
    }

    const jobId = enqueueJob({
      userId: auth.user.id,
      projectId: id,
      type: "analyze",
    });

    updateProject(auth.user.id, id, { status: "queued" });
    logActivity({
      userId: auth.user.id,
      type: "analysis_started",
      message: `Analisis AI dimulai untuk "${project.title}"`,
      projectId: id,
      metadata: { jobId },
    });

    return jsonOk({ jobId }, { status: 202 });
  } catch (error) {
    return handleRouteError(error);
  }
}
