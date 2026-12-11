"use client";

import { contentReviewNotice } from "@/lib/i18n/content";
import { useI18n, type Lang } from "@/lib/i18n";

export function ContentLanguageNotice({ actual, requested, reviewRequired }: {
  actual: Lang;
  requested?: Lang;
  reviewRequired?: boolean;
}) {
  const { lang, t } = useI18n();
  const englishFallback = actual === "en" && (requested ?? lang) !== actual;
  if (!englishFallback && !reviewRequired) return null;
  return (
    <div className="mb-3 text-sm leading-5 text-muted">
      {englishFallback && <p>{t("shell.languageFallback")}</p>}
      {reviewRequired && <p>{contentReviewNotice[lang]}</p>}
    </div>
  );
}
