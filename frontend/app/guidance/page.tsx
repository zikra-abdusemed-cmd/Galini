"use client";

import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";

type Guidance = { content: string; sections: {title:string;content:string}[]; sources: {title?:string;url?:string}[]; disclaimer: string };
export default function PublicGuidancePage() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Guidance | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try { const result = await api<{data:Guidance}>("/api/v1/assistant/guidance", {method:"POST", body:JSON.stringify({content:question})}); setAnswer(result.data); }
    catch { setError("Guidance is temporarily unavailable. Please try again."); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-3xl px-4 py-10"><Link className="text-pink-700 underline" href="/">Galini</Link>
    <h1 className="mt-6 font-display text-4xl">Get guidance</h1>
    <p className="mt-3 text-sm text-muted">Available without an account. This guest request is not saved in Galini. Avoid including names or details that identify you.</p>
    <form className="mt-6 space-y-3" onSubmit={(e)=>void submit(e)}><label className="block" htmlFor="question">What would you like help with?</label>
      <textarea id="question" required maxLength={4000} value={question} onChange={(e)=>setQuestion(e.target.value)} className="min-h-32 w-full rounded-xl border border-pink-200 p-3" />
      {error ? <p role="alert" className="text-danger">{error}</p> : null}<Button disabled={busy}>{busy ? "Preparing guidance…" : "Get guidance"}</Button>
    </form>
    {answer ? <article className="mt-8 space-y-5 rounded-2xl border border-pink-100 bg-white p-5"><p className="whitespace-pre-wrap">{answer.content}</p>
      {answer.sections.map((s,i)=><section key={i}><h2 className="font-semibold">{s.title}</h2><p className="mt-1 whitespace-pre-wrap">{s.content}</p></section>)}
      <p className="text-sm text-muted">{answer.disclaimer}</p></article> : null}
  </main>;
}
