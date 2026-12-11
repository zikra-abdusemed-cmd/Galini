"use client";
import { LANGS, useI18n } from "@/lib/i18n";

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="min-w-0 max-w-full">
      <div role="group" aria-label={t("shell.language")} className="inline-grid max-w-full grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1">
        {LANGS.map((l) => (
          <button
            key={l.code}
            type="button"
            lang={l.code}
            onClick={() => setLang(l.code)}
            aria-pressed={lang === l.code}
            className={`min-h-11 rounded-lg px-2 text-sm ${lang === l.code ? "bg-pink-100 font-semibold text-ink" : "text-muted hover:bg-pink-50"}`}
          >
            {l.label}
          </button>
        ))}
      </div>
    </div>
  );
}
