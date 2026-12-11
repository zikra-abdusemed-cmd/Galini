"use client";

import { useEffect, useState } from "react";
import { PublicNavigation } from "@/components/layout/PublicNavigation";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { ContentLanguageNotice } from "@/components/shared/ContentLanguageNotice";

type Contact = { id: string; name: string; purpose: string; number: string; tel: string|null; location: string; hours: string; source_url: string; additional_sources: string[]; source_publication_date: string|null; last_verified: string; direct_verification_date: string|null; verification_status: string; verification_method: string; notice: string };
export default function EmergencyPage() {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<Contact[]>([]);
  useEffect(() => { void api<{data:{items:Contact[]}}>("/api/v1/emergency-contacts").then((r) => setItems(r.data.items)).catch(() => setItems([])); }, []);
  return <div className="galini-product min-h-dvh"><PublicNavigation /><main className="product-frame max-w-3xl">
    <h1 className="product-title font-display">{t("public.emergencyTitle")}</h1>
    <p className="product-intro mt-3 text-sm text-muted">{t("public.emergencyIntro")}</p>
    {lang !== "en" ? <ContentLanguageNotice actual="en" /> : null}
    <div className="mt-6 space-y-4">{items.map((item) => <article key={item.id} className="product-card">
      <h2 className="text-lg font-semibold">{item.name}</h2><p className="mt-1">{item.purpose}</p>
      {item.tel?<a className="mt-2 inline-flex min-h-11 items-center text-xl font-semibold text-danger underline" href={item.tel}>{item.number}</a>:<p className="mt-3 text-lg font-semibold">{item.number} · {item.verification_status === "INACTIVE" ? t("public.inactive") : t("public.pendingVerification")}</p>}
      <p className="mt-1 text-sm">{item.location} · {item.hours}</p>
      <p className="mt-2 text-xs text-muted">{t("public.status")}: {t(({DIRECTLY_VERIFIED:"public.directlyVerifiedStatus",SOURCE_CHECKED:"public.sourceChecked",PENDING_VERIFICATION:"public.pendingStatus",INACTIVE:"public.inactiveStatus"} as const)[item.verification_status as "DIRECTLY_VERIFIED"|"SOURCE_CHECKED"|"PENDING_VERIFICATION"|"INACTIVE"] ?? "public.pendingStatus")} · {t("public.reviewed")} {item.last_verified}{item.source_publication_date?` · ${t("public.sourceDate")} ${item.source_publication_date}`:` · ${t("public.sourceDateMissing")}`}</p>
      <p className="mt-2 text-sm text-muted">{item.notice}</p>
      <p className="mt-2 text-xs text-muted">{t("public.source")}: <a className="underline" href={item.source_url} target="_blank" rel="noreferrer">{t("public.primarySource")}</a>{item.additional_sources.map((url)=><span key={url}> · <a className="underline" href={url} target="_blank" rel="noreferrer">{t("public.additionalSource")}</a></span>)}</p>
      {item.direct_verification_date?<p className="mt-1 text-xs">{t("public.directlyVerified")} {item.direct_verification_date}.</p>:<p className="mt-1 text-xs text-muted">{t("public.directCallNotDone")}</p>}
    </article>)}</div>
  </main></div>;
}
