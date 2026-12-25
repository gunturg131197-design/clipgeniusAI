import { execute } from "@/lib/db";
import { handleRouteError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { destroyCurrentSession } from "@/lib/auth/session";
import { deleteUserStorage } from "@/lib/storage";

export const runtime = "nodejs";

export async function DELETE(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const body = await readJson<{ confirm?: string }>(request).catch(() => ({ confirm: "" }));
    if (body.confirm !== "HAPUS" && body.confirm !== "DELETE") {
      return jsonOk({ deleted: false, message: "Konfirmasi tidak cocok." }, { status: 400 });
    }
    await deleteUserStorage(result.auth.user.id);
    execute("DELETE FROM users WHERE id = ?", result.auth.user.id);
    await destroyCurrentSession();
    return jsonOk({ deleted: true, redirect: "/" });
  } catch (error) {
    return handleRouteError(error);
  }
}
