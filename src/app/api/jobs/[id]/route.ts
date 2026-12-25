import { handleRouteError, jsonError, jsonOk } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { getJob } from "@/lib/jobs/queue";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const job = getJob(result.auth.user.id, id);
    if (!job) return jsonError("Pekerjaan tidak ditemukan.", "NOT_FOUND", 404);
    return jsonOk({ job });
  } catch (error) {
    return handleRouteError(error);
  }
}
