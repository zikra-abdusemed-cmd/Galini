"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { awarenessLabels, awarenessStats, education } from "@/lib/i18n/awareness";

const section = "mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20";
const button = "inline-flex min-h-12 items-center justify-center rounded-xl px-5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export default function PublicLandingPage() {
  const { t, lang } = useI18n();
  const labels = awarenessLabels[lang];
  const [hidden, setHidden] = useState<string[]>([]);
  const visibleStats = awarenessStats.filter((stat) => !hidden.includes(stat.id));

  return (
    <div className="overflow-hidden">
      <section className="relative bg-gradient-to-br from-pink-50 via-[#fffaf5] to-purple-50">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.2fr_.8fr] md:items-center lg:px-8 lg:py-24">
          <div>
            <p className="mb-4 text-sm font-semibold uppercase tracking-[.18em] text-pink-700">Galini · Protect. Preserve. Respond.</p>
            <h1 className="max-w-2xl font-display text-4xl font-semibold leading-tight tracking-tight text-stone-900 sm:text-5xl lg:text-6xl">Your safety. Your voice. Your choice.</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-stone-700">{labels.intro} Galini addresses gender-based violence at home, in relationships, at work and online. Explore information without pressure and choose what feels right for you.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className={`${button} bg-pink-700 text-white hover:bg-pink-800`} href="/guidance">Get Guidance</Link>
              <Link className={`${button} border border-stone-300 bg-white/80 text-stone-800 hover:bg-white`} href="/support-directory">Find Support</Link>
              <Link className={`${button} text-stone-800 underline decoration-pink-500 underline-offset-4`} href="/emergency">Emergency information</Link>
            </div>
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-stone-600">{labels.privacy}</p>
          </div>
          <div aria-hidden="true" className="relative mx-auto flex aspect-square w-full max-w-sm items-center justify-center rounded-[2.5rem] bg-white/70 shadow-soft ring-1 ring-pink-100">
            <div className="absolute inset-7 rounded-full border border-pink-200" /><div className="absolute inset-14 rounded-full border border-purple-200" />
            <div className="relative flex h-40 w-40 items-center justify-center rounded-[2.5rem] bg-gradient-to-br from-pink-200 to-purple-200 text-6xl font-semibold text-purple-900 shadow-lg">G</div>
            <span className="absolute bottom-10 rounded-full bg-white px-4 py-2 text-sm font-medium text-stone-700 shadow">Your choices stay yours</span>
          </div>
        </div>
      </section>

      <section id="awareness" className={section} aria-labelledby="awareness-heading">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-pink-700">{labels.statistics}</p>
          <h2 id="awareness-heading" className="mt-3 font-display text-3xl font-semibold text-stone-900 sm:text-4xl">{labels.awareness}</h2>
          <p className="mt-3 leading-relaxed text-muted">These figures come from different surveys and definitions. Read each source and measure before comparing them; they are national research, never Galini incident reports.</p>
          {lang !== "en" && <p className="mt-3 rounded-xl bg-beige-50 p-3 text-sm text-stone-700" lang={lang}>{labels.draft}</p>}
        </div>
        {visibleStats.length > 0 ? <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleStats.map((stat) => <article key={stat.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-soft">
            <div className="flex items-start justify-between gap-3"><p className="font-display text-4xl font-semibold text-pink-700">{stat.value}</p><button type="button" aria-label={`${labels.close}: ${stat.title}`} onClick={() => setHidden((items) => [...items, stat.id])} className="min-h-11 rounded-lg px-3 text-sm text-muted underline underline-offset-2 hover:bg-pink-50">{labels.close}</button></div>
            <h3 className="mt-2 text-lg font-semibold">{stat.title}</h3><p className="mt-2 text-sm leading-relaxed text-muted">{stat.detail}</p>
            <p className="mt-4 text-xs font-medium text-stone-700">{stat.population} · {stat.period}</p>
            <details className="mt-4 border-t border-line pt-3 text-sm"><summary className="min-h-11 cursor-pointer py-2 font-medium text-pink-700">{labels.more}</summary>
              <dl className="space-y-2 text-xs leading-relaxed text-muted"><div><dt className="inline font-semibold">{labels.sources}: </dt><dd className="inline">{stat.organization}; {stat.published}. {stat.measure}</dd></div><div><dt className="inline font-semibold">Source: </dt><dd className="inline"><a className="underline" href={stat.url} target="_blank" rel="noreferrer">Open original publication<span className="sr-only"> (opens in a new tab)</span></a></dd></div></dl>
            </details>
          </article>)}
        </div> : <button type="button" onClick={() => setHidden([])} className={`${button} mt-8 border border-pink-300 text-pink-800 hover:bg-pink-50`}>{labels.restore}</button>}
        {hidden.length > 0 && visibleStats.length > 0 && <button type="button" onClick={() => setHidden([])} className="mt-5 min-h-11 rounded-lg px-3 text-sm font-medium text-pink-700 underline underline-offset-2">{labels.restore} ({hidden.length})</button>}
      </section>

      <section className="bg-[#fbf6f2]" aria-labelledby="education-heading"><div className={section}>
        <p className="text-sm font-semibold uppercase tracking-widest text-pink-700">Education · 12 topics</p><h2 id="education-heading" className="mt-3 font-display text-3xl font-semibold">{labels.education}</h2>
        {lang !== "en" && <p lang={lang} className="mt-3 text-sm text-muted">{labels.draft}</p>}
        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{education[lang].map((item, i) => <details key={item.title} className="group rounded-2xl border border-line bg-white p-5 shadow-soft"><summary className="min-h-11 cursor-pointer list-none font-semibold"><span className="mr-3 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-pink-50 text-pink-800" aria-hidden="true">{["◈", "♡", "✳", "◌", "↗", "⌘"][i % 6]}</span>{item.title}<span className="float-right text-pink-700 group-open:rotate-45" aria-hidden="true">＋</span></summary><p lang={lang} className="mt-3 text-sm leading-relaxed text-muted">{item.body}</p></details>)}</div>
      </div></section>

      <section className={section} aria-labelledby="campaign-heading"><div className="grid gap-8 rounded-[2rem] bg-purple-950 p-7 text-white sm:p-10 md:grid-cols-[1fr_auto] md:items-center">
        <div><p className="text-sm font-semibold uppercase tracking-widest text-pink-200">Survivor safety · privacy · protection</p><h2 id="campaign-heading" className="mt-3 font-display text-3xl font-semibold">{labels.campaign}</h2><p className="mt-4 max-w-2xl leading-relaxed text-purple-100">You deserve support without judgment, pressure or unnecessary exposure. Explore digital safety, guidance and support options at your own pace. Changes to passwords, tracking or evidence can sometimes increase risk; consider what is safest in your circumstances.</p><p className="mt-4 text-sm text-pink-100">{labels.noPressure}</p></div>
        <div className="flex flex-wrap gap-3 md:max-w-56"><Link href="/guidance" className={`${button} bg-white text-purple-950 hover:bg-pink-50`}>Get Guidance</Link><Link href="/safety" className={`${button} border border-white/40 text-white hover:bg-white/10`}>Explore safety</Link><Link href="/safety-plan" className={`${button} border border-white/40 text-white hover:bg-white/10`}>Create a Safety Plan</Link></div>
      </div></section>

      <section className="border-y border-line bg-white"><div className={section}>
        <h2 className="font-display text-3xl font-semibold">{labels.independence}</h2><p className="mt-3 max-w-3xl leading-relaxed text-muted">Skills, financial knowledge and economic opportunities may support independence. This optional pathway is separate from emergency and GBV support. Galini does not provide loans, grants, jobs or financial products.</p>
        <h3 className="mt-8 font-display text-2xl font-semibold">{labels.learn}</h3><p className="mt-2 max-w-3xl text-sm text-muted">Official online learning catalogs; access, language and course availability may vary by location. Checked 11 Dec 2026.</p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
          ["Microsoft Learn", "Free self-paced modules on digital, technical and professional skills.", "https://learn.microsoft.com/training/"],
          ["IBM SkillsBuild", "Free learning resources and courses; eligibility and credentials vary.", "https://skillsbuild.org/"],
          ["Cisco Networking Academy", "Networking, cybersecurity and digital skills courses; course terms vary.", "https://www.netacad.com/"],
          ["freeCodeCamp", "Free coding curriculum and practice for web development and programming.", "https://www.freecodecamp.org/"],
        ].map(([name, description, url]) => <li key={name} className="rounded-2xl border border-line bg-surface p-5"><h4 className="font-semibold">{name}</h4><p className="mt-2 text-sm leading-relaxed text-muted">{description}</p><a href={url} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-pink-700 underline underline-offset-2">Visit official site<span className="sr-only"> (opens in a new tab)</span></a></li>)}</ul>
      </div></section>

      <section id="find-support" className={section}><div className="grid gap-5 md:grid-cols-2"><article className="rounded-2xl border border-line bg-white p-6"><h2 className="font-display text-2xl font-semibold">{labels.about}</h2><p className="mt-3 leading-relaxed text-muted">Galini is a privacy-focused platform for guidance, documentation, safety planning and information about support options. It is not a law firm, therapist or emergency service, and does not guarantee legal admissibility.</p><Link href="/support-directory" className="mt-4 inline-flex min-h-11 items-center font-semibold text-pink-700 underline underline-offset-2">Find Support</Link></article><article id="emergency-help" className="rounded-2xl border border-pink-200 bg-pink-50 p-6"><h2 className="font-display text-2xl font-semibold">Emergency and essential information</h2><p className="mt-3 leading-relaxed text-stone-700">Emergency guidance is available without signing in. If you are in immediate danger, contact local emergency services or a trusted person when it is safe to do so.</p><Link href="/emergency" className="mt-4 inline-flex min-h-11 items-center font-semibold text-pink-800 underline underline-offset-2">Open emergency information</Link></article></div></section>
      <footer className="border-t border-line bg-[#fbf6f2]"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:px-6 lg:px-8"><p>Galini · Protect. Preserve. Respond.</p><nav aria-label="Footer" className="flex flex-wrap gap-4"><Link href="/guidance" className="underline">Get Guidance</Link><Link href="/support-directory" className="underline">Find Support</Link><Link href="/emergency" className="underline">Emergency information</Link><Link href="/safety" className="underline">Safety information</Link></nav></div></footer>
    </div>
  );
}
