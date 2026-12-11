"use client";

import Link from "next/link";
import { PublicHeader } from "@/components/layout/QuickExit";
import { useI18n } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-8">
      <PublicHeader />
      <h1 className="font-display text-2xl">{t("ui.notFound")}</h1>
      <Link className="inline-flex min-h-11 items-center text-pink-700 underline" href="/">{t("nav.home")}</Link>
    </main>
  );
}
