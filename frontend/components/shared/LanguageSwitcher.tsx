"use client";
import { LANGS, useI18n } from "@/lib/i18n";

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("shell.language")} className="inline-flex overflow-hidden rounded-xl border border-line bg-surface">
      {LANGS.map((l) => (
        <button
          key={l.code}
          lang={l.code}
          onClick={() => setLang(l.code)}
          aria-pressed={lang === l.code}
          className={`min-h-11 px-2.5 text-sm ${lang === l.code ? "bg-pink-100 font-semibold text-ink" : "text-muted hover:bg-pink-50"}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
