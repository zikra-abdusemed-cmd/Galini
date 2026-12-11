"use client";

import Link from "next/link";
import { AccountFrame } from "@/components/layout/AccountFrame";
import { useI18n } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <AccountFrame>
      <h1 className="font-display text-2xl">{t("ui.notFound")}</h1>
      <Link className="inline-flex min-h-11 items-center text-pink-700 underline" href="/">{t("nav.home")}</Link>
    </AccountFrame>
  );
}
