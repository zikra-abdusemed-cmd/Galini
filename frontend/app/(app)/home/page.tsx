"use client";

import { PageHeader } from "@/components/ui/Feedback";
import { ContentLanguageNotice } from "@/components/shared/ContentLanguageNotice";
import { PageContainer } from "@/components/ui/FeatureLayout";
import { api } from "@/lib/api";
import { useI18n, type Key } from "@/lib/i18n";
import { localizeField, type GuidanceCatalog } from "@/lib/i18n/content";
import { useAuth } from "@/lib/auth/AuthContext";
import { awarenessLabels, awarenessStats, education } from "@/lib/i18n/awareness";
import { SurvivorConsultationOverview } from "@/features/survivor-dashboard/SurvivorConsultationOverview";
import Link from "next/link";
import Script from "next/script";
import { useEffect, useState } from "react";

// The companion character's appearance, exactly as provided for the Home page.
const MINI_ME_LOOK =
  "b:f;s:c68a63;e:lashes.4a2c1d;bl:0;h:wavy.3b2a22;j:none.a7c4e0;br:none;t:hoodie.ecd3d8;p:baggy.823a46;o:none.3b5a8a;f:sneakers.ffffff;a:freckles,earrings-hoop,necklace.a9b89c";

const areas: { href: string; title: Key; body: Key }[] = [
  { href: "/assistant", title: "nav.guidance", body: "home.guidance.body" },
  { href: "/safety-plan", title: "nav.safetyPlan", body: "home.plan.body" },
  { href: "/evidence", title: "nav.evidence", body: "home.evidence.body" },
  { href: "/support", title: "nav.support", body: "home.support.body" },
  { href: "/emergency", title: "public.emergency", body: "public.emergencyIntro" },
  { href: "/privacy", title: "nav.privacy", body: "home.privacy.body" },
];

export default function HomePage() {
  const { t, lang } = useI18n();
  const { me } = useAuth();
  const [catalog, setCatalog] = useState<GuidanceCatalog | null>(null);
  const scenarios = catalog?.scenarios.map((scenario) => ({ id: scenario.id, ...localizeField(scenario, "title", lang) })) ?? [];
  const companionCopy = {
    label: t("home.mini.label"),
    intro: [t("home.mini.hello"), t("home.mini.intro"), t("home.mini.tagline"), t("home.mini.look")],
    welcomeBack: t("home.mini.back"),
    pickup: t("home.mini.pickup").split("|").map((line) => line.trim()),
    angry: t("home.mini.angry").split("|").map((line) => line.trim()),
    softLanding: t("home.mini.landing"),
    dizzy: t("home.mini.dizzy"),
    ouch: t("home.mini.ouch"),
    scoot: t("home.mini.scoot"),
  };

  useEffect(() => {
    // Optional shortcuts only: if this fails, the main route into guidance still works.
    api<{ data: GuidanceCatalog }>("/api/v1/assistant/scenarios")
      .then((response) => setCatalog(response.data))
      .catch(() => setCatalog(null));
  }, []);

  return (
    <PageContainer>
      {/* Self-hosted copy: loading it from its original domain would reveal every Home visit to a third party. */}
      <Script src="/vendor/mini-me.js" type="module" strategy="afterInteractive" />
      {/* A floating companion: it positions itself over the page and removes itself when you leave Home. */}
      <mini-me name={t("app.name")} look={MINI_ME_LOOK} lines={t("home.mini.lines")} ui-copy={JSON.stringify(companionCopy)} />
      <PageHeader eyebrow={t("home.eyebrow")} title={t("home.title")} description={t("home.description")} />

      <section aria-labelledby="home-guidance" className="rounded-card border border-pink-100 bg-pink-50 p-6 sm:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <h2 id="home-guidance" className="font-display text-2xl font-semibold text-ink">{t("home.guidance.title")}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{t("home.guidance.body")}</p>
          </div>
          <Link href="/assistant"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-pink-600 px-5 text-sm font-medium text-white transition-colors hover:bg-pink-700">
            {t("home.guidance.cta")}
          </Link>
        </div>
        {scenarios.length > 0 && (
          <div className="mt-6 border-t border-pink-200 pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-pink-700">{t("home.common")}</p>
            <ContentLanguageNotice actual={scenarios.some((scenario) => scenario.lang !== lang) ? "en" : lang}
              reviewRequired={catalog?.translation_review?.[lang] === "review_required"} />
            <ul className="mt-3 flex flex-wrap gap-2">
              {scenarios.map((scenario) => (
                <li key={scenario.id}>
                  <Link href={`/assistant?scenario=${encodeURIComponent(scenario.id)}`}
                    lang={scenario.lang}
                    className="inline-flex min-h-10 items-center rounded-full border border-pink-200 bg-surface px-4 text-sm text-ink transition-colors hover:border-pink-400">
                    {scenario.text}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="home-more" className="mt-10">
        <h2 id="home-more" className="font-display text-2xl font-semibold text-ink">{t("home.more")}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{t("home.connectNote")}</p>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {areas.map((area) => (
            <li key={area.href} className="flex flex-col rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-pink-200 hover:bg-pink-50/40">
              <h3 className="font-display text-lg font-semibold text-ink">
                <Link href={area.href} className="rounded-sm hover:text-pink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-pink-700">
                  {t(area.title)}
                </Link>
              </h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted">{t(area.body)}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href={area.href} className="inline-flex min-h-11 items-center rounded-xl border border-pink-200 px-4 text-sm font-semibold text-pink-800 hover:bg-white">
                  {area.href === "/assistant" ? t("home.guidance.cta") : t("plan.open")} <span aria-hidden="true" className="ml-2">→</span>
                </Link>
                {area.href === "/support" && <Link href="/support/chat" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-pink-800 underline underline-offset-4 hover:bg-white">{t("chat.title")}</Link>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-8 max-w-2xl text-xs leading-5 text-muted">{t("home.privacy")}</p>

      {me?.role === "lawyer" && <Link href="/lawyer/dashboard" className="mt-8 inline-flex min-h-11 items-center rounded-xl bg-pink-700 px-4 font-medium text-white">{t("role.lawyer")} · {t("dash.title")}</Link>}
      {me?.role === "psychologist" && <Link href="/psychologist/dashboard" className="mt-8 inline-flex min-h-11 items-center rounded-xl bg-pink-700 px-4 font-medium text-white">{t("role.psychologist")} · {t("dash.title")}</Link>}
      {me?.role === "counselor" && <Link href="/counsellor/dashboard" className="mt-8 inline-flex min-h-11 items-center rounded-xl bg-pink-700 px-4 font-medium text-white">{t("role.counselor")} · {t("dash.title")}</Link>}
      <SurvivorConsultationOverview />
      {(me?.role === "user" || me?.role === "survivor") && <section aria-labelledby="survivor-awareness" className="mt-10 rounded-2xl border border-line bg-white p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-pink-700">{awarenessLabels[lang].statistics}</p>
        <h2 id="survivor-awareness" className="mt-2 font-display text-2xl font-semibold">{awarenessLabels[lang].awareness}</h2>
        {lang !== "en" && <p lang={lang} className="mt-2 text-sm text-muted">{awarenessLabels[lang].draft}</p>}
        <p lang="en" className="mt-3 max-w-3xl text-sm leading-6 text-muted"><strong className="mr-1 font-display text-xl text-pink-700">{awarenessStats[0]!.value}</strong>{awarenessStats[0]!.detail} <a className="underline" href={awarenessStats[0]!.url} target="_blank" rel="noreferrer">{awarenessStats[0]!.organization} · {awarenessStats[0]!.published}</a></p>
        <h3 className="mt-5 font-semibold">{awarenessLabels[lang].education}</h3>
        <ul className="mt-2 grid gap-3 sm:grid-cols-3">{education[lang].slice(0, 3).map((item) => <li key={item.title} lang={lang} className="rounded-xl bg-beige-50 p-3"><p className="font-medium">{item.title}</p><p className="mt-1 text-sm leading-5 text-muted">{item.body}</p></li>)}</ul>
      </section>}
    </PageContainer>
  );
}
