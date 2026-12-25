"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/types";

interface I18nContextValue {
  locale: Locale;
  dict: Dictionary;
  setLocale: (locale: Locale) => void;
  pending: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  locale,
  dict,
  children,
}: {
  locale: Locale;
  dict: Dictionary;
  children: ReactNode;
}) {
  const router = useRouter();
  const [current, setCurrent] = useState<Locale>(locale);
  const [pending, setPending] = useState(false);

  const setLocale = useCallback(
    (next: Locale) => {
      if (next === current) return;
      document.cookie = `cg_locale=${next}; path=/; max-age=31536000; samesite=lax`;
      setCurrent(next);
      setPending(true);
      void fetch("/api/preferences/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      }).finally(() => {
        router.refresh();
        setPending(false);
      });
    },
    [current, router],
  );

  const value = useMemo(
    () => ({ locale: current, dict, setLocale, pending }),
    [current, dict, setLocale, pending],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return ctx;
}
