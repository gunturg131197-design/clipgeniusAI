import { handleRouteError, jsonOk, paginationFromRequest } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { countClips, listClips } from "@/lib/repos/clips";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { page, limit, offset } = paginationFromRequest(request, 24);
    const url = new URL(request.url);
    const clips = listClips(result.auth.user.id, {
      status: url.searchParams.get("status") ?? undefined,
      projectId: url.searchParams.get("projectId") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      limit,
      offset,
    });
    return jsonOk({ clips, total: countClips(result.auth.user.id), page, limit });
  } catch (error) {
    return handleRouteError(error);
  }
}
