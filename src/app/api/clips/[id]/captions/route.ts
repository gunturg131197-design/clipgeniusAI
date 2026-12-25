import { get } from "@/lib/db";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { getClip, getClipBundle } from "@/lib/repos/clips";
import { getDefaultBrandTemplate } from "@/lib/repos/brand";
import { enqueueJob } from "@/lib/jobs/queue";
import { generateCaptionsSchema } from "@/lib/validation";
import type { ProcessingJob } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const bundle = getClipBundle(result.auth.user.id, id);
    if (!bundle) return jsonError("Klip tidak ditemukan.", "NOT_FOUND", 404);
    const template = getDefaultBrandTemplate(result.auth.user.id);
    return jsonOk({
      captions: bundle.captions,
      brandVoiceSample: template?.brand_voice_sample ?? null,
      suggestion: bundle.moment?.transcript_text ?? bundle.clip.caption_text ?? "",
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { auth } = result;
    const { id } = await params;
    const clip = getClip(auth.user.id, id);
    if (!clip) return jsonError("Klip tidak ditemukan.", "NOT_FOUND", 404);

    const active = get<ProcessingJob>(
      "SELECT * FROM processing_jobs WHERE clip_id = ? AND type = 'captions' AND status IN ('queued','running') LIMIT 1",
      id,
    );
    if (active) return jsonError("Caption untuk klip ini sedang dibuat.", "JOB_ACTIVE", 409, { jobId: active.id });

    const input = generateCaptionsSchema.parse(await readJson(request));
    const jobId = enqueueJob({
      userId: auth.user.id,
      projectId: clip.project_id,
      clipId: id,
      type: "captions",
      payload: {
        clipId: id,
        kinds: input.kinds,
        brandVoiceSample: input.brandVoiceSample,
        tone: input.tone,
      },
    });
    return jsonOk({ jobId }, { status: 202 });
  } catch (error) {
    return handleRouteError(error);
  }
}
