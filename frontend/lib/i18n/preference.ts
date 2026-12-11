const LOCALES = ["en", "am", "om", "ti"] as const;
export type Lang = (typeof LOCALES)[number];
export const STORAGE_KEY = "galini.lang";
export const LANGUAGE_COOKIE = "galini_lang";

export function isLang(value: unknown): value is Lang {
  return LOCALES.some((code) => code === value);
}

export function preferredLanguage(saved: string | null, browserLanguage?: string): Lang {
  if (isLang(saved)) return saved;
  const primary = browserLanguage?.toLowerCase().split("-")[0];
  return isLang(primary) ? primary : "en";
}
