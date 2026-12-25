import { handleRouteError, jsonError } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { getClipBundle } from "@/lib/repos/clips";
import { getTranscript } from "@/lib/repos/projects";
import { buildSrt } from "@/lib/media/subtitles";
import { slugify } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const bundle = getClipBundle(result.auth.user.id, id);
    if (!bundle) return jsonError("Klip tidak ditemukan.", "NOT_FOUND", 404);
    const transcript = getTranscript(bundle.project.id);
    if (!transcript) return jsonError("Transkrip belum tersedia.", "NO_TRANSCRIPT", 404);
    const srt = buildSrt(
      transcript.segments,
      bundle.clip.start_seconds,
      bundle.clip.end_seconds,
      bundle.subtitleSettings.overrides,
    );
    return new Response(srt, {
      headers: {
        "Content-Type": "application/x-subrip; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slugify(bundle.clip.title) || "clip"}.srt"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
