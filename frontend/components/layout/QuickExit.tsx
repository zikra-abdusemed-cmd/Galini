"use client";
import { Wordmark } from "@/components/shared/Wordmark";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
      className="min-h-11 cursor-pointer rounded-lg border border-beige-300 bg-beige-50 px-4 text-sm font-medium text-text transition-colors duration-200 hover:bg-beige-100"
    >
      {t("ui.leavePage")}
    </button>
  );
}

/** Header for pages shown before sign-in: brand link, language choice and quick exit. */
export function PublicHeader() {
  const { t } = useI18n();
  const path = usePathname();
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <Link href="/" className="inline-flex min-h-11 items-center font-display text-2xl text-pink-700"><Wordmark label={t("app.name")} /></Link>
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/guidance" aria-current={path === "/guidance" ? "page" : undefined} className="product-nav-link text-sm text-pink-700 underline">{t("nav.getGuidance")}</Link>
        <Link href="/support-directory" aria-current={path === "/support-directory" ? "page" : undefined} className="product-nav-link text-sm text-pink-700 underline">{t("nav.findSupport")}</Link>
        <Link href="/emergency" aria-current={path === "/emergency" ? "page" : undefined} className="product-nav-link text-sm text-pink-700 underline">{t("nav.emergency")}</Link>
        <LanguageSwitcher />
        <QuickExitButton />
      </div>
    </div>
  );
}
