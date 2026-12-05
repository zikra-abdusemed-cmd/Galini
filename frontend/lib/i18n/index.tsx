"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { am } from "./am";
import { en, type Dict } from "./en";

export type Lang = "en" | "am";
export type Key = keyof Dict;
export const LANGS: { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "am", label: "አማርኛ" },
];
const DICTS: Record<Lang, Dict> = { en, am };
const STORAGE_KEY = "galini.lang";

/** Pure translate function (also used by tests). Falls back to English, then to the key. */
export function translate(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  const raw = DICTS[lang][key] ?? en[key] ?? key;
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : raw;
}

export const locale = (lang: Lang) => (lang === "am" ? "am-ET" : "en-GB");

interface Ctx { lang: Lang; setLang: (l: Lang) => void; t: (key: Key, vars?: Record<string, string | number>) => string }
const I18nContext = createContext<Ctx | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  // Load the saved choice after mount (SSR renders English; avoids hydration mismatch).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "am" || saved === "en") setLangState(saved);
      else if (navigator.language?.toLowerCase().startsWith("am")) setLangState("am");
    } catch { /* storage can be blocked: the page works without it */ }
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch { /* ignore */ }
  }, []);

  const value = useMemo<Ctx>(() => ({ lang, setLang, t: (k, v) => translate(lang, k, v) }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const c = useContext(I18nContext);
  if (!c) throw new Error("useI18n must be used inside <LanguageProvider>");
  return c;
}

/** Turn any error into text in the user's language, keyed by the backend's stable error code. */
export function errorText(e: unknown, t: Ctx["t"]): string {
  // Feature clients throw { code }; lib/api's ApiClientError carries { body: { code } }.
  const err = e as { code?: string; body?: { code?: string } } | null;
  const code = err?.code ?? err?.body?.code;
  const key = `err.${code}` as Key;
  return code && key in en ? t(key) : t("err.generic");
}
