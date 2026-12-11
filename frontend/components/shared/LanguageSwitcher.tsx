"use client";
import { LANGS, useI18n } from "@/lib/i18n";

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <label className="inline-flex min-w-0 items-center gap-2">
      <span className="sr-only">{t("shell.language")}</span>
      <select
        aria-label={t("shell.language")}
        value={lang}
        onChange={(event) => setLang(event.target.value as typeof lang)}
        className="min-h-11 max-w-full rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
      >
        {LANGS.map((item) => (
          <option key={item.code} value={item.code} lang={item.code}>{item.label}</option>
        ))}
      </select>
    </label>
  );
}
