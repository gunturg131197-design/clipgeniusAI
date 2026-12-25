import { redirect } from "next/navigation";
import { getCurrentAuth, type AuthContext } from "@/lib/auth/session";

export async function requireAuth(nextPath = "/dashboard"): Promise<AuthContext> {
  const auth = await getCurrentAuth();
  if (!auth) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return auth;
}

export type ApiAuthResult =
  | { ok: true; auth: AuthContext }
  | { ok: false; response: Response };

export async function apiRequireAuth(): Promise<ApiAuthResult> {
  const auth = await getCurrentAuth();
  if (!auth) {
    return {
      ok: false,
      response: Response.json(
        { error: "Anda perlu masuk terlebih dahulu.", code: "UNAUTHORIZED" },
        { status: 401 },
      ),
    };
  }
  return { ok: true, auth };
}
