import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { setupSchema } from "@/lib/validation";
import { createOwner, isSetupRequired } from "@/lib/auth/owner";
import { createSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = rateLimit(rateLimitKey(request, "setup"), 5, 30 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Terlalu banyak percobaan. Coba lagi nanti.", "RATE_LIMITED", 429);
    }
    if (!isSetupRequired()) {
      return jsonError("Ruang kerja sudah dikonfigurasi. Silakan masuk.", "OWNER_EXISTS", 409);
    }

    const data = setupSchema.parse(await readJson(request));
    const user = createOwner({
      name: data.name,
      email: data.email,
      password: data.password,
    });
    await createSession(user.id);
    return jsonOk({ userId: user.id, redirect: "/dashboard" }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "OWNER_EXISTS") {
      return jsonError("Ruang kerja sudah dikonfigurasi. Silakan masuk.", "OWNER_EXISTS", 409);
    }
    return handleRouteError(error);
  }
}
