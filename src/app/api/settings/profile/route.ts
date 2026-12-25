import { execute, get, nowIso } from "@/lib/db";
import { handleRouteError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { profileSchema } from "@/lib/validation";
import type { Profile } from "@/lib/types";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { auth } = result;
    const input = profileSchema.parse(await readJson(request));
    execute(
      `UPDATE profiles SET
        full_name = COALESCE(?, full_name),
        locale = COALESCE(?, locale),
        updated_at = ?
       WHERE user_id = ?`,
      input.fullName ?? null,
      input.locale ?? null,
      nowIso(),
      auth.user.id,
    );
    const profile = get<Profile>("SELECT * FROM profiles WHERE user_id = ?", auth.user.id);
    return jsonOk({ profile });
  } catch (error) {
    return handleRouteError(error);
  }
}
