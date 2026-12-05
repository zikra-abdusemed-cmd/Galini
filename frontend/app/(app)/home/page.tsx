"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui/Feedback";
import { useI18n, type Key } from "@/lib/i18n";

const tools = [
  { href: "/evidence", title: "nav.evidence", description: "home.evidence" },
  { href: "/support", title: "nav.support", description: "home.support" },
  { href: "/safety-plan", title: "nav.safetyPlan", description: "home.plan" },
  { href: "/privacy", title: "nav.privacy", description: "home.privacy" },
] satisfies { href: string; title: Key; description: Key }[];

export default function HomePage() {
  const { t } = useI18n();
  return (
    <div className="max-w-5xl">
      <PageHeader title={t("home.title")} description={t("home.intro")} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:gap-8">
        <section className="rounded-card border-l-2 border-brand bg-brand-soft p-5 sm:p-6" aria-labelledby="home-primary">
          <h2 id="home-primary" className="text-xl font-semibold text-ink">{t("home.guidanceTitle")}</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted">{t("home.guidance")}</p>
          <Link href="/assistant" className="mt-4 inline-flex min-h-control items-center rounded-control bg-brand px-4 py-2 text-sm font-medium text-on-action hover:bg-brand-hover">
            {t("nav.guidance")} <span className="ml-2" aria-hidden="true">→</span>
          </Link>
        </section>
        <section aria-labelledby="home-tools">
          <h2 id="home-tools" className="border-b border-line pb-3 text-lg font-semibold">{t("home.tools")}</h2>
          <ul className="divide-y divide-line">
            {tools.map(({ href, title, description }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-control items-start justify-between gap-3 rounded-control px-2 py-3 hover:bg-surface-subtle">
                  <div>
                    <h3 className="text-sm font-semibold text-brand">{t(title)}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">{t(description)}</p>
                  </div>
                  <span className="shrink-0 text-brand" aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="mt-6 max-w-3xl border-t border-line pt-4 text-sm leading-6 text-muted">{t("home.safety")}</p>
    </div>
  );
}
