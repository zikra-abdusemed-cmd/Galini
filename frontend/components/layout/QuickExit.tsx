"use client";

import Link from "next/link";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { useI18n } from "@/lib/i18n";

export const DEFAULT_EXIT_URL = "https://www.wikipedia.org/";

export function quickExit(url = DEFAULT_EXIT_URL) {
  window.location.replace(url);
}

export function QuickExitButton({ url = DEFAULT_EXIT_URL }: { url?: string }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => quickExit(url)}
      className="min-h-11 cursor-pointer rounded-full border border-beige-300 bg-beige-50 px-4 text-sm font-medium text-text transition-colors duration-200 hover:bg-beige-100"
    >
      {t("ui.leavePage")}
    </button>
  );
}

/** Header for pages shown before sign-in: brand link, language choice and quick exit. */
export function PublicHeader() {
  const { t } = useI18n();
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
      <Link href="/" className="font-display text-2xl italic text-pink-600">{t("app.name")}</Link>
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/guidance" className="rounded-full px-3 py-2 text-sm text-pink-700 underline">{t("nav.getGuidance")}</Link>
        <Link href="/support-directory" className="rounded-full px-3 py-2 text-sm text-pink-700 underline">{t("nav.findSupport")}</Link>
        <Link href="/emergency" className="rounded-full px-3 py-2 text-sm text-pink-700 underline">{t("nav.emergency")}</Link>
        <LanguageSwitcher />
        <QuickExitButton />
      </div>
    </div>
  );
}
