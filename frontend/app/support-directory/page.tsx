"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

type Provider = {id:string;name:string;service_type:string;description:string;service_area:string;contact_method:string;languages:string;availability:string;verified:boolean;verification_status:"SOURCE_CHECKED"|"DIRECTLY_VERIFIED"|"PENDING_VERIFICATION"|"INACTIVE";phone_number:string|null;phone_pending_verification:boolean;email:string|null;email_pending_verification:boolean;website:string|null;eligibility_information:string|null;verification_source:string|null;source_publication_date:string|null;last_verified:string|null;direct_verification_date:string|null;verification_method:string;needs_review:boolean;review_due:string|null;trust_note:string};
const statusLabel: Record<Provider["verification_status"], string> = {SOURCE_CHECKED:"Source checked",DIRECTLY_VERIFIED:"Directly verified",PENDING_VERIFICATION:"Pending verification",INACTIVE:"Inactive"};
export default function PublicSupportDirectory() {
  const [items,setItems]=useState<Provider[]>([]); const [error,setError]=useState(false);
  useEffect(()=>{void api<{data:{items:Provider[]}}>("/api/v1/providers").then(r=>setItems(r.data.items)).catch(()=>setError(true));},[]);
  return <main className="mx-auto max-w-4xl px-4 py-10"><Link className="text-pink-700 underline" href="/">Galini</Link><h1 className="mt-6 font-display text-4xl">Find support</h1>
    <p className="mt-3 text-sm text-muted">Browse without an account. Galini does not automatically contact providers or send your information.</p>
    {error?<p className="mt-6" role="alert">The directory is temporarily unavailable.</p>:null}
    <div className="mt-6 grid gap-4 md:grid-cols-2">{items.map(p=><article key={p.id} className="rounded-2xl border border-pink-100 bg-white p-5">
      <div className="flex items-start justify-between gap-3"><h2 className="font-display text-xl">{p.name}</h2><span className="rounded-full bg-beige-50 px-3 py-1 text-xs">{statusLabel[p.verification_status]}</span></div>
      <p className="mt-3 text-sm">{p.description}</p><p className="mt-3 text-sm">{p.service_area} · {p.availability}</p><p className="mt-1 text-sm">Contact: {p.contact_method} · Languages: {p.languages}</p>
      {p.phone_number?<p className="mt-3">Phone: <a className="text-pink-700 underline" href={`tel:${p.phone_number}`}>{p.phone_number}</a></p>:null}
      {p.phone_pending_verification?<p className="mt-3 text-sm">Phone details are withheld until they can be checked.</p>:null}
      {p.email?<p className="mt-2">Email: <a className="text-pink-700 underline" href={`mailto:${p.email}`}>{p.email}</a></p>:null}
      {p.email_pending_verification?<p className="mt-2 text-sm">Email details are withheld until they can be checked.</p>:null}
      {p.website?<p className="mt-2"><a className="text-pink-700 underline" href={p.website} target="_blank" rel="noreferrer">Provider information</a></p>:null}
      {p.eligibility_information?<p className="mt-2 text-sm">{p.eligibility_information}</p>:null}
      {p.verification_source?<p className="mt-2 text-xs">Source: <a className="underline" href={p.verification_source} target="_blank" rel="noreferrer">verification source</a>{p.source_publication_date?` · source date ${p.source_publication_date}`:" · source publication date not stated"} · reviewed {p.last_verified}</p>:null}
      {p.direct_verification_date?<p className="mt-1 text-xs">Directly confirmed {p.direct_verification_date}.</p>:null}
      <p className="mt-2 text-xs text-muted">{p.trust_note}{p.needs_review?` Review due: ${p.review_due}.`:""}</p>
    </article>)}</div>
  </main>;
}
