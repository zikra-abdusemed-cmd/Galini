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
  const localContacts = items.filter((item) => item.id === "addis-police-991" || item.id === "addis-ambulance-907");
  return <div className="galini-product min-h-dvh"><PublicNavigation /><main className="product-frame max-w-3xl">
    <h1 className="product-title font-display">{t("public.emergencyTitle")}</h1>
    <p className="product-intro mt-3 text-sm text-muted">Emergency contacts listed here serve Addis Ababa.</p>
    {lang !== "en" ? <ContentLanguageNotice actual="en" /> : null}
    <div className="mt-6 space-y-4">{localContacts.map((item) => <article key={item.id} className="product-card">
      <h2 className="text-lg font-semibold">{item.name}</h2><p className="mt-1">{item.purpose}</p>
      {item.tel ? <a className="mt-2 inline-flex min-h-11 items-center text-xl font-semibold text-danger underline" href={item.tel}>{item.number}</a> : null}
      <p className="mt-1 text-sm">{item.location}</p>
      <a className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-pink-700 underline" href={item.source_url} target="_blank" rel="noreferrer">{t("public.providerInfo")}</a>
    </article>)}</div>
  </main></div>;
}
