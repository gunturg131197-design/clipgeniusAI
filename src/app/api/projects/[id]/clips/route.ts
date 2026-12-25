import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { getProject, listMoments } from "@/lib/repos/projects";
import { createClipFromMoment } from "@/lib/repos/clips";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const project = getProject(result.auth.user.id, id);
    if (!project) return jsonError("Proyek tidak ditemukan.", "NOT_FOUND", 404);

    const body = await readJson<{ momentIds?: string[] }>(request);
    const momentIds = Array.isArray(body.momentIds) ? body.momentIds.slice(0, 20) : [];
    if (momentIds.length === 0) {
      return jsonError("Pilih minimal satu momen.", "NO_MOMENTS", 400);
    }

    const owned = listMoments(id).filter((moment) => momentIds.includes(moment.id));
    if (owned.length === 0) {
      return jsonError("Momen tidak ditemukan pada proyek ini.", "NOT_FOUND", 404);
    }

    const clipIds: string[] = [];
    for (const moment of owned) {
      clipIds.push(createClipFromMoment(result.auth.user.id, moment.id));
    }
    return jsonOk({ clipIds, created: clipIds.length }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
