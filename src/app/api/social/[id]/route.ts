import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { deleteSocialPost, updateSocialPostStatus } from "@/lib/repos/clips";
import { z } from "zod";

export const runtime = "nodejs";

const patchSchema = z.object({
  status: z.enum(["draft", "scheduled", "published"]),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const input = patchSchema.parse(await readJson(request));
    updateSocialPostStatus(result.auth.user.id, id, input.status);
    return jsonOk({ updated: true });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    deleteSocialPost(result.auth.user.id, id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
