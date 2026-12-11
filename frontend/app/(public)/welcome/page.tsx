"use client";

import Link from "next/link";
import { PageContainer } from "@/components/ui/FeatureLayout";
import { PageHeader } from "@/components/ui/Feedback";
import { landingCopy } from "@/lib/landing/copy";
import { useI18n } from "@/lib/i18n";

const linkClass = "inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 text-sm font-medium hover:border-pink-400 hover:bg-pink-50";

export default function PublicLandingPage() {
  const { t, lang } = useI18n();
  return (
    <PageContainer width="narrow">
      <PageHeader title={t("app.name")} description={t("public.intro")} />
      <nav aria-label={t("nav.label")} className="mb-8 flex flex-wrap gap-3">
        <Link className={linkClass} href="/">{landingCopy[lang].about}</Link>
        <Link className={linkClass} href="/guidance">{t("nav.guidance")}</Link>
        <Link className={linkClass} href="/safety">{t("public.safety")}</Link>
        <Link className={linkClass} href="#find-support">{t("nav.support")}</Link>
        <Link className={linkClass} href="#emergency-help">{t("public.emergency")}</Link>
      </nav>
      <div className="grid gap-4 sm:grid-cols-2">
        <section id="find-support" aria-labelledby="find-support-title" className="rounded-card border border-line bg-surface p-5">
          <h2 id="find-support-title" className="font-display text-xl font-semibold">{t("nav.support")}</h2>
          <p className="mt-2 text-sm text-muted">{t("public.supportPending")}</p>
        </section>
        <section id="emergency-help" aria-labelledby="emergency-help-title" className="rounded-card border border-line bg-surface p-5">
          <h2 id="emergency-help-title" className="font-display text-xl font-semibold">{t("public.emergency")}</h2>
          <p className="mt-2 text-sm text-muted">{t("public.emergencyPending")}</p>
        </section>
      </div>
      <Link href="/login" className="mt-6 inline-flex min-h-11 items-center text-sm font-medium text-pink-700 underline">{t("auth.signIn")}</Link>
    </PageContainer>
  );
}
