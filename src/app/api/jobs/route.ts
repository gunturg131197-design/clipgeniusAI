import { all, get } from "@/lib/db";
import { handleRouteError, jsonOk } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import type { ProcessingJob } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId");
    const activeOnly = url.searchParams.get("active") === "1";
    const jobs = projectId
      ? all<ProcessingJob>(
          `SELECT * FROM processing_jobs WHERE user_id = ? AND project_id = ? ${
            activeOnly ? "AND status IN ('queued','running')" : ""
          } ORDER BY created_at DESC LIMIT 30`,
          result.auth.user.id,
          projectId,
        )
      : all<ProcessingJob>(
          `SELECT * FROM processing_jobs WHERE user_id = ? ${
            activeOnly ? "AND status IN ('queued','running')" : ""
          } ORDER BY created_at DESC LIMIT 30`,
          result.auth.user.id,
        );
    return jsonOk({ jobs });
  } catch (error) {
    return handleRouteError(error);
  }
}
