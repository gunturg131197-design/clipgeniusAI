import { cookies } from "next/headers";
import { appConfig } from "@/lib/config";
import { getDictionary } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/types";

export const LOCALE_COOKIE = "cg_locale";

export async function getLocale(): Promise<Locale> {
  try {
    const store = await cookies();
    const value = store.get(LOCALE_COOKIE)?.value;
    if (value === "en" || value === "id") return value;
  } catch {
    // cookies unavailable during static rendering
  }
  return appConfig.defaultLocale;
}

export async function getServerI18n() {
  const locale = await getLocale();
  return { locale, dict: getDictionary(locale) };
}

export function normalizeLocale(value: unknown): Locale {
  return value === "en" ? "en" : "id";
}
