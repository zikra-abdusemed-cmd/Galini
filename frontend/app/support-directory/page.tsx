"use client";

import { useEffect, useState } from "react";
import { PublicNavigation } from "@/components/layout/PublicNavigation";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { ContentLanguageNotice } from "@/components/shared/ContentLanguageNotice";
import { localizedProviderDescription } from "@/lib/i18n/provider-content";

type Provider = {id:string;name:string;service_type:string;description:string;service_area:string;contact_method:string;languages:string;availability:string;verified:boolean;verification_status:"SOURCE_CHECKED"|"DIRECTLY_VERIFIED"|"PENDING_VERIFICATION"|"INACTIVE";phone_number:string|null;phone_pending_verification:boolean;email:string|null;email_pending_verification:boolean;website:string|null;eligibility_information:string|null;verification_source:string|null;source_publication_date:string|null;last_verified:string|null;direct_verification_date:string|null;verification_method:string;needs_review:boolean;review_due:string|null;trust_note:string};
export default function PublicSupportDirectory() {
  const { t, lang } = useI18n();
  const [items,setItems]=useState<Provider[]>([]); const [error,setError]=useState(false);
  useEffect(()=>{void api<{data:{items:Provider[]}}>("/api/v1/providers").then(r=>setItems(r.data.items)).catch(()=>setError(true));},[]);
  return <div className="galini-product min-h-dvh"><PublicNavigation /><main className="product-frame max-w-6xl"><h1 className="product-title font-display">{t("public.directoryTitle")}</h1>
    <p className="product-intro mt-3 text-sm text-muted">{t("public.directoryIntro")}</p>
    {lang !== "en" ? <ContentLanguageNotice actual="en" /> : null}
    {error?<p className="mt-6" role="alert">{t("public.directoryUnavailable")}</p>:null}
    <div className="product-directory mt-6">{items.map(p=>{const description=localizedProviderDescription(p.id,lang,p.description); return <article key={p.id} className="product-card">
      <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-display text-xl">{p.name}</h2><span className="rounded-full bg-beige-50 px-3 py-1 text-xs">{t(({SOURCE_CHECKED:"public.sourceChecked",DIRECTLY_VERIFIED:"public.directlyVerifiedStatus",PENDING_VERIFICATION:"public.pendingStatus",INACTIVE:"public.inactiveStatus"} as const)[p.verification_status])}</span></div>
      <p lang={description.translated?lang:"en"} className="mt-3 text-sm">{description.text}</p>{description.translated?<ContentLanguageNotice actual={lang} reviewRequired />:null}<div className="mt-4 border-y border-line py-3"><p className="text-sm">{p.service_area} · {p.availability}</p><p className="mt-1 text-sm">{t("public.contact")}: {p.contact_method} · {t("sup.languages")}: {p.languages}</p>
      {p.phone_number?<p className="mt-3">{t("public.phone")}: <a className="text-pink-700 underline" href={`tel:${p.phone_number}`}>{p.phone_number}</a></p>:null}
      {p.phone_pending_verification?<p className="mt-3 text-sm">{t("public.phoneWithheld")}</p>:null}
      {p.email?<p className="mt-2">{t("public.email")}: <a className="text-pink-700 underline" href={`mailto:${p.email}`}>{p.email}</a></p>:null}
      {p.email_pending_verification?<p className="mt-2 text-sm">{t("public.emailWithheld")}</p>:null}
      {p.website?<p className="mt-2"><a className="text-pink-700 underline" href={p.website} target="_blank" rel="noreferrer">{t("public.providerInfo")}</a></p>:null}
      {p.eligibility_information?<p className="mt-2 text-sm">{p.eligibility_information}</p>:null}
      </div>
      {p.verification_source?<p className="mt-4 text-sm">{t("public.source")}: <a className="underline" href={p.verification_source} target="_blank" rel="noreferrer">{t("public.verificationSource")}</a>{p.source_publication_date?` · ${t("public.sourceDate")} ${p.source_publication_date}`:` · ${t("public.sourcePublicationMissing")}`} · {t("public.reviewed")} {p.last_verified}</p>:null}
      {p.direct_verification_date?<p className="mt-1 text-xs">{t("public.directlyConfirmed")} {p.direct_verification_date}.</p>:null}
      <p className="mt-2 text-sm text-muted">{p.trust_note}{p.needs_review?` ${t("public.reviewDue")}: ${p.review_due}.`:""}</p>
    </article>})}</div>
  </main></div>;
}
