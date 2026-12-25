import { get } from "@/lib/db";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { logActivity } from "@/lib/activity";
import type { User } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = rateLimit(rateLimitKey(request, "login"), 12, 5 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError(
        `Terlalu banyak percobaan masuk. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
        "RATE_LIMITED",
        429,
      );
    }
    const data = loginSchema.parse(await readJson(request));
    const user = get<User>("SELECT * FROM users WHERE email = ?", data.email);
    if (!user || !verifyPassword(data.password, user.password_hash)) {
      return jsonError("Email atau kata sandi salah.", "INVALID_CREDENTIALS", 401);
    }
    await createSession(user.id);
    logActivity({ userId: user.id, type: "login", message: "Masuk ke ruang kerja" });
    return jsonOk({ redirect: "/dashboard" });
  } catch (error) {
    return handleRouteError(error);
  }
}
