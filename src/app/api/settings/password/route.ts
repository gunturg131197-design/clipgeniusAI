import { execute, nowIso } from "@/lib/db";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { changePasswordSchema } from "@/lib/validation";
import { hashPassword, validatePasswordStrength, verifyPassword } from "@/lib/auth/password";
import { logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { auth } = result;
    const input = changePasswordSchema.parse(await readJson(request));
    if (!verifyPassword(input.currentPassword, auth.user.password_hash)) {
      return jsonError("Kata sandi saat ini salah.", "WRONG_PASSWORD", 400);
    }
    const strength = validatePasswordStrength(input.newPassword);
    if (strength) return jsonError(strength, "WEAK_PASSWORD", 422);
    execute(
      "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
      hashPassword(input.newPassword),
      nowIso(),
      auth.user.id,
    );
    // Revoke every other session after a password change.
    execute("DELETE FROM sessions WHERE user_id = ? AND id != ?", auth.user.id, auth.sessionId);
    logActivity({ userId: auth.user.id, type: "password_changed", message: "Kata sandi diubah" });
    return jsonOk({ changed: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
