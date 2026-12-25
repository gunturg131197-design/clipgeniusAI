import { cookies } from "next/headers";
import { handleRouteError, jsonOk, readJson } from "@/lib/api";
import { getCurrentAuth } from "@/lib/auth/session";
import { LOCALE_COOKIE, normalizeLocale } from "@/lib/i18n/server";
import { execute, nowIso } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await readJson<{ locale?: string }>(request);
    const locale = normalizeLocale(body.locale);
    const store = await cookies();
    store.set(LOCALE_COOKIE, locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    const auth = await getCurrentAuth();
    if (auth) {
      execute(
        "UPDATE profiles SET locale = ?, updated_at = ? WHERE user_id = ?",
        locale,
        nowIso(),
        auth.user.id,
      );
    }
    return jsonOk({ locale });
  } catch (error) {
    return handleRouteError(error);
  }
}
