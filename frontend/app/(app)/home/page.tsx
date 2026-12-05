"use client";

import { Card } from "@/components/ui/Card";
import { PageHeader, PrivacyNotice } from "@/components/ui/Feedback";
import { useI18n, type Key } from "@/lib/i18n";
import Link from "next/link";

const modules: { href: string; title: Key; body: Key }[] = [
  { href: "/assistant", title: "home.guidance.title", body: "home.guidance.body" },
  { href: "/evidence", title: "nav.evidence", body: "home.evidence.body" },
  { href: "/support", title: "nav.support", body: "home.support.body" },
  { href: "/safety-plan", title: "nav.safetyPlan", body: "home.plan.body" },
];

export default function HomePage() {
  const { t } = useI18n();
  return (
    <div>
      <PageHeader eyebrow={t("home.eyebrow")} title={t("home.title")} description={t("home.description")} />
      <div className="mb-8">
        <PrivacyNotice>{t("home.privacy")}</PrivacyNotice>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {modules.map((item) => (
          <Link key={item.href} href={item.href} className="block">
            <Card className="h-full transition-colors duration-200 hover:border-pink-200 hover:bg-pink-50">
              <h2 className="font-display text-2xl">{t(item.title)}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{t(item.body)}</p>
            </Card>
          </Link>
        ))}
      </div>
      <p className="mt-8 text-sm text-muted">
        {t("home.privacyPrompt")}{" "}
        <Link href="/privacy" className="text-pink-600">
          {t("nav.privacy")}
        </Link>
      </p>
    </div>
  );
}
