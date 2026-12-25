import { handleRouteError, jsonError, jsonOk } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { revokeSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    if (id === result.auth.sessionId) {
      return jsonError("Tidak dapat mencabut sesi yang sedang digunakan.", "CURRENT_SESSION", 400);
    }
    const revoked = await revokeSession(result.auth.user.id, id);
    return jsonOk({ revoked });
  } catch (error) {
    return handleRouteError(error);
  }
}
