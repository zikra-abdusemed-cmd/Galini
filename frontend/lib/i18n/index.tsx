"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { am } from "./am";
import { en, type Dict } from "./en";
import { om } from "./om";
import { ti } from "./ti";
import { isLang, LANGUAGE_COOKIE, preferredLanguage, STORAGE_KEY, type Lang } from "./preference";

export { isLang, preferredLanguage, STORAGE_KEY, type Lang } from "./preference";

export type Key = keyof Dict;
export const LANGS = [
  { code: "en", label: "English", locale: "en-GB" },
  { code: "am", label: "አማርኛ", locale: "am-ET" },
  { code: "om", label: "Afaan Oromoo", locale: "om-ET" },
  { code: "ti", label: "ትግርኛ", locale: "ti-ET" },
] as const satisfies readonly { code: Lang; label: string; locale: string }[];
const DICTS: Record<Lang, Dict> = { en, am, om, ti };

export function isBilingualLocale(lang: Lang): lang is Lang {
  return lang === "en" || lang === "am" || lang === "om" || lang === "ti";
}

/** Reply language expected from older Guidance servers that omit the language field. */
export function bilingualLocale(lang: Lang): Lang {
  return isBilingualLocale(lang) ? lang : "en";
}

/** Pure translate function (also used by tests). Falls back to English, then to the key. */
export function translate(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  const raw = (isLang(lang) ? DICTS[lang][key] : undefined) ?? en[key] ?? key;
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : raw;
}

export const locale = (lang: Lang) => LANGS.find(({ code }) => code === lang)?.locale ?? "en-GB";

interface Ctx { lang: Lang; setLang: (l: Lang) => void; t: (key: Key, vars?: Record<string, string | number>) => string }
const I18nContext = createContext<Ctx | null>(null);

function rememberErrorPageLanguage(lang: Lang) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  // This cookie only carries the locale for server-rendered errors.
  try {
    document.cookie = `${LANGUAGE_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  } catch { /* cookies can be blocked independently of browser storage */ }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  // Load the saved choice after mount (SSR renders English; avoids hydration mismatch).
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* storage can be blocked */ }
    if (isLang(saved)) rememberErrorPageLanguage(saved);
    setLangState(preferredLanguage(saved, navigator.language));
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.querySelector('meta[name="description"]')?.setAttribute("content", translate(lang, "app.description"));
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    if (!isLang(l)) return;
    setLangState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch { /* ignore */ }
    rememberErrorPageLanguage(l);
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
export function errorKey(e: unknown): Key {
  // Feature clients throw { code }; lib/api's ApiClientError carries { body: { code } }.
  const err = e as { code?: string; body?: { code?: string } } | null;
  const code = err?.code ?? err?.body?.code;
  const key = `err.${code}` as Key;
  return code && key in en ? key : "err.generic";
}

export function errorText(e: unknown, t: Ctx["t"]): string {
  return t(errorKey(e));
}
