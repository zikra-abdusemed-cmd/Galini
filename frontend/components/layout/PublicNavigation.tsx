"use client";

import { PublicHeader } from "./QuickExit";
import { useI18n } from "@/lib/i18n";

export function PublicNavigation() {
  const { t } = useI18n();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6 lg:px-10">
        <PublicHeader />
        <p className="text-xs text-muted">{t("public.exitLimits")}</p>
      </div>
    </header>
  );
}
