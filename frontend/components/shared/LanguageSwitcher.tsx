"use client";
import { LANGS, useI18n } from "@/lib/i18n";

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("shell.language")} className="inline-flex rounded-control border border-control bg-surface">
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          onClick={() => setLang(l.code)}
          aria-pressed={lang === l.code}
          className={`relative min-h-control min-w-control px-2.5 text-sm first:rounded-l-control last:rounded-r-control focus-visible:z-10 ${lang === l.code ? "bg-brand-soft font-semibold text-brand underline underline-offset-4" : "text-muted hover:bg-surface-subtle"}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
