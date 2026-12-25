import { get } from "@/lib/db";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { getClipBundle, updateClip } from "@/lib/repos/clips";
import { getDefaultBrandTemplate } from "@/lib/repos/brand";
import { enqueueJob } from "@/lib/jobs/queue";
import type { ProcessingJob } from "@/lib/types";
import { getSourceVideo } from "@/lib/repos/projects";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

interface RenderBody {
  resolution?: "720p" | "1080p";
  framing?: "fill" | "fit";
  focusX?: number;
  trimSilence?: boolean;
  mute?: boolean;
  normalizeAudio?: boolean;
  subtitlesEnabled?: boolean;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { auth } = result;
    const { id } = await params;

    const limit = rateLimit(`render:${auth.user.id}`, 120, 60 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Terlalu banyak render. Coba lagi nanti.", "RATE_LIMITED", 429);
    }

    const bundle = getClipBundle(auth.user.id, id);
    if (!bundle) return jsonError("Klip tidak ditemukan.", "NOT_FOUND", 404);

    const source = getSourceVideo(bundle.project.id);
    if (!source?.storage_path) {
      return jsonError("Video sumber belum siap. Jalankan analisis terlebih dahulu.", "NO_SOURCE", 400);
    }

    const active = get<ProcessingJob>(
      "SELECT * FROM processing_jobs WHERE clip_id = ? AND type = 'render' AND status IN ('queued','running') LIMIT 1",
      id,
    );
    if (active) return jsonError("Klip ini sedang dirender.", "JOB_ACTIVE", 409, { jobId: active.id });

    const body = (await request.json().catch(() => ({}))) as RenderBody;
    const resolution = body.resolution === "720p" ? "720p" : "1080p";
    const template = getDefaultBrandTemplate(auth.user.id);

    const jobId = enqueueJob({
      userId: auth.user.id,
      projectId: bundle.project.id,
      clipId: id,
      type: "render",
      payload: {
        clipId: id,
        resolution,
        framing: body.framing === "fit" ? "fit" : "fill",
        focusX: typeof body.focusX === "number" ? body.focusX : 0.5,
        trimSilence: Boolean(body.trimSilence),
        mute: Boolean(body.mute),
        normalizeAudio: Boolean(body.normalizeAudio),
        subtitlesEnabled: body.subtitlesEnabled !== false,
        logoPath: template?.logo_path ?? null,
      },
    });

    updateClip(auth.user.id, id, { status: "rendering" });
    return jsonOk({ jobId, resolution }, { status: 202 });
  } catch (error) {
    return handleRouteError(error);
  }
}
