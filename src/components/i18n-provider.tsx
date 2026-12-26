"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  createT,
  dirOf,
  LANG_COOKIE,
  type Lang,
  type TFunction,
} from "@/lib/i18n";

type I18nContextValue = {
  lang: Lang;
  dir: "rtl" | "ltr";
  t: TFunction;
  setLang: (lang: Lang) => void;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const router = useRouter();
  const t = useMemo(() => createT(lang), [lang]);

  const setLang = useCallback(
    (next: Lang) => {
      if (next === lang) return;
      document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = next;
      document.documentElement.dir = dirOf(next);
      router.refresh();
    },
    [lang, router],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, dir: dirOf(lang), t, setLang }),
    [lang, t, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
