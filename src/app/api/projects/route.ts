import { appConfig } from "@/lib/config";
import { handleRouteError, jsonError, jsonOk, paginationFromRequest, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { createProjectSchema } from "@/lib/validation";
import { countProjects, createProject, listProjects } from "@/lib/repos/projects";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { page, limit, offset } = paginationFromRequest(request, 24);
    const url = new URL(request.url);
    const projects = listProjects(result.auth.user.id, {
      status: url.searchParams.get("status") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      limit,
      offset,
    });
    const total = countProjects(result.auth.user.id, url.searchParams.get("status") ?? undefined);
    return jsonOk({ projects, total, page, limit });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { auth } = result;
    const limit = rateLimit(`project-create:${auth.user.id}`, 60, 60 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Terlalu banyak proyek dibuat. Coba lagi nanti.", "RATE_LIMITED", 429);
    }
    const input = createProjectSchema.parse(await readJson(request));
    const projectId = createProject(auth.user.id, input);
    return jsonOk(
      {
        projectId,
        maxUploadBytes: appConfig.limits.maxUploadBytes,
        redirect: `/dashboard/projects/${projectId}`,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
