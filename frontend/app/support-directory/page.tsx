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
    <div className="product-directory mt-6">{items.filter((p) => p.verification_status !== "INACTIVE" && p.verification_status !== "PENDING_VERIFICATION" && (p.website || (p.phone_number && !p.phone_pending_verification) || (p.email && !p.email_pending_verification))).map(p=>{const description=localizedProviderDescription(p.id,lang,p.description); return <article key={p.id} className="product-card">
      <h2 className="font-display text-xl">{p.name}</h2>
      <p lang={description.translated?lang:"en"} className="mt-3 text-sm">{description.text.split(/(?<=[.!?])\s+/).filter((sentence) => !/verification|not confirmed|not published|pending confirmation|not directly confirmed|has not been confirmed/i.test(sentence)).join(" ")}</p>{description.translated?<ContentLanguageNotice actual={lang} reviewRequired />:null}<div className="mt-4 border-y border-line py-3"><p className="text-sm">{p.service_area}</p>
      {p.languages && !/not (confirmed|published|stated)|unknown/i.test(p.languages)?<p className="mt-1 text-sm">{t("sup.languages")}: {p.languages}</p>:null}
      {p.phone_number && !p.phone_pending_verification?<p className="mt-3">{t("public.phone")}: <a className="text-pink-700 underline" href={`tel:${p.phone_number}`}>{p.phone_number}</a></p>:null}
      {p.email && !p.email_pending_verification?<p className="mt-2">{t("public.email")}: <a className="text-pink-700 underline" href={`mailto:${p.email}`}>{p.email}</a></p>:null}
      {p.website?<p className="mt-2"><a className="text-pink-700 underline" href={p.website} target="_blank" rel="noreferrer">{t("public.providerInfo")}</a></p>:null}
      {p.eligibility_information && !/not confirmed|not published|pending|ask .* about/i.test(p.eligibility_information)?<p className="mt-2 text-sm">{p.eligibility_information}</p>:null}
      </div>
    </article>})}</div>
  </main></div>;
}
