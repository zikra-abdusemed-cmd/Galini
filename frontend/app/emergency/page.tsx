"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

type Contact = { id: string; name: string; purpose: string; number: string; tel: string|null; location: string; hours: string; source_url: string; additional_sources: string[]; source_publication_date: string|null; last_verified: string; direct_verification_date: string|null; verification_status: string; verification_method: string; notice: string };
export default function EmergencyPage() {
  const [items, setItems] = useState<Contact[]>([]);
  useEffect(() => { void api<{data:{items:Contact[]}}>("/api/v1/emergency-contacts").then((r) => setItems(r.data.items)).catch(() => setItems([])); }, []);
  return <main className="mx-auto max-w-3xl px-4 py-10"><Link className="text-pink-700 underline" href="/">Galini</Link>
    <h1 className="mt-6 font-display text-4xl">Emergency contacts</h1>
    <p className="mt-3 text-sm text-muted">Public information; no account required. Numbers may have different availability by location. If a number does not connect, seek local help if safe.</p>
    <div className="mt-6 space-y-4">{items.map((item) => <article key={item.id} className="rounded-2xl border border-pink-100 bg-white p-5">
      <h2 className="text-lg font-semibold">{item.name}</h2><p className="mt-1">{item.purpose}</p>
      {item.tel?<a className="mt-3 inline-block text-2xl font-semibold text-pink-700 underline" href={item.tel}>{item.number}</a>:<p className="mt-3 text-lg font-semibold">{item.number} · {item.verification_status === "INACTIVE" ? "inactive" : "pending verification"}</p>}
      <p className="mt-1 text-sm">{item.location} · {item.hours}</p>
      <p className="mt-2 text-xs text-muted">Status: {item.verification_status} · reviewed {item.last_verified}{item.source_publication_date?` · source date ${item.source_publication_date}`:" · source date not stated"}</p>
      <p className="mt-2 text-sm text-muted">{item.notice}</p>
      <p className="mt-2 text-xs text-muted">Source: <a className="underline" href={item.source_url} target="_blank" rel="noreferrer">primary source</a>{item.additional_sources.map((url)=><span key={url}> · <a className="underline" href={url} target="_blank" rel="noreferrer">additional source</a></span>)}</p>
      {item.direct_verification_date?<p className="mt-1 text-xs">Directly verified {item.direct_verification_date}.</p>:<p className="mt-1 text-xs text-muted">Direct call verification has not been performed.</p>}
    </article>)}</div>
  </main>;
}
