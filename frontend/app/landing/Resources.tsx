"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { EmpowermentPathway } from "@/components/shared/EmpowermentPathway";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth/AuthContext";
import { useI18n } from "@/lib/i18n";
import { landingCopy } from "@/lib/landing/copy";
import { education, statMessages } from "@/lib/landing/messages";
import { learning, statistics, topics } from "@/lib/landing/research";
import { LandingFrame } from "./LandingFrame";
import { Icon, topicIcons } from "./LandingIcons";
import s from "./landing.module.css";

function External({ href, children }: { href: string; children: ReactNode }) {
  return <a className={s.textLink} href={href} rel="noreferrer" referrerPolicy="no-referrer">{children}<Icon name="external" size={15} /></a>;
}

function DisclosureMark() {
  return <svg className={s.disclosureMark} width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M4 9h10" /><path d="M9 4v10" /></svg>;
}

function Dashboard() {
  const { lang } = useI18n();
  const c = landingCopy[lang];
  const [hidden, setHidden] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const returnFocus = useRef<HTMLHeadingElement>(null);
  const card = (item: (typeof statistics)[number]) => {
    const [title, description] = statMessages[lang][item.id];
    return (
      <article key={item.id} className={s.stat} aria-labelledby={`stat-${item.id}`}>
        <button type="button" className={s.dismiss} aria-label={`${c.hide} · ${title}`} onClick={() => {
          setHidden((previous) => [...previous, item.id]);
          setAnnouncement(`${c.hidden} ${title}`);
          returnFocus.current?.focus({ preventScroll: true });
        }}><Icon name="close" size={17} /></button>
        <span className={s.statType}>{c[item.category]}</span>
        <div className={s.statNumber}>{item.value}%</div>
        <h3 id={`stat-${item.id}`}>{title}</h3>
        <p>{description}</p>
        <details className={s.source}>
          <summary>{c.source}<DisclosureMark /></summary>
          <p lang="en">{item.source}</p>
          <dl><dt>{c.geography}</dt><dd>{c.ethiopia}</dd><dt>{c.age}</dt><dd>{item.age}</dd><dt>{c.period}</dt><dd>{item.period}</dd><dt>{c.publication}</dt><dd>{item.publication ?? c.undated}</dd></dl>
          <External href={item.url}>{c.read}</External>
          {item.secondary && <External href={item.secondary}>{c.related}</External>}
        </details>
      </article>
    );
  };
  const visible = statistics.filter((item) => !hidden.includes(item.id));
  return (
    <section id="awareness" className={s.awareness} aria-labelledby="awareness-heading">
      <div className={s.wrap}>
        <div className={s.sectionIntro}>
          <p className={s.label}>{c.research}</p>
          <h2 id="awareness-heading" tabIndex={-1} ref={returnFocus}>{c.researchTitle}</h2>
          <p>{c.researchIntro}</p>
        </div>
        <p role="status" className="sr-only">{announcement}</p>
        {hidden.length > 0 && <button className={s.restore} onClick={() => {
          returnFocus.current?.focus({ preventScroll: true });
          setHidden([]);
          setAnnouncement(c.restore);
        }}>{c.restore} ({hidden.length})</button>}
        {visible.length === 0 && <p>{c.none}</p>}
        <div className={s.statGrid}>{visible.filter((item) => item.highlighted).map(card)}</div>
        {visible.some((item) => !item.highlighted) && <details className={s.more}>
          <summary>{c.more}<DisclosureMark /></summary>
          <div className={s.moreGrid}>{visible.filter((item) => !item.highlighted).map(card)}</div>
        </details>}
      </div>
    </section>
  );
}

export function Resources() {
  const { lang, t } = useI18n();
  const { status } = useAuth();
  const c = landingCopy[lang];

  const content = (
    <>
      <header className={`${s.wrap} ${s.pageTitle}`}>
        <h1>{c.resourcesTitle}</h1>
        {lang !== "en" && <p>{c.review}</p>}
      </header>
      <Dashboard />
        <section className={`${s.wrap} ${s.section}`} aria-labelledby="education-heading">
          <div className={s.sectionIntro}><p className={s.label}>{c.education}</p><h2 id="education-heading">{c.educationTitle}</h2><p>{c.educationIntro}</p></div>
          <div className={s.topicGrid}>{topics.map((id) => {
            const [name, description] = education[lang][id];
            const href = id === "support" || id === "health" ? "/support-directory" : id === "digital" ? "/safety-privacy#digital-safety" : "/guidance";
            return <details className={s.topic} key={id}><summary><span className={s.iconTile}><Icon name={topicIcons[id]} /></span><span>{name}</span><DisclosureMark /></summary><div><p>{description}</p><Link className={s.textLink} href={href}>{href === "/support-directory" ? t("nav.findSupport") : href === "/safety-privacy#digital-safety" ? c.online : t("nav.getGuidance")}<Icon name="arrow" size={15} /></Link></div></details>;
          })}</div>
        </section>
        <section id="learning" className={`${s.wrap} ${s.section}`} aria-labelledby="learning-heading">
          <div className={s.sectionIntro}><p className={s.label}>{c.learning}</p><h2 id="learning-heading">{c.learningTitle}</h2><p>{c.learningNote}</p></div>
          <div className={s.resourceGrid}>{learning.map((item) => <article className={s.tool} key={item.id}><span className={s.iconTile}><Icon name="book" size={23} /></span><h3 lang="en">{item.name}</h3><p>{c[item.id]}</p><External href={item.url}>{item.name}</External></article>)}
            <article className={s.tool}><span className={s.iconTile}><Icon name="book" size={23} /></span><h3 lang="en">Digital Ethiopia Learning</h3><p lang="en">Online learning in digital skills, career development, and emerging technologies from Ethiopia’s Ministry of Innovation and Technology.</p><External href="https://learning.gov.et/">Digital Ethiopia Learning</External></article>
          </div>
        </section>
        <section className={s.future} aria-labelledby="future-heading">
          <div className={`${s.wrap} ${s.futureInner}`}>
            <div><p className={s.label}>{c.pathway}</p><h2 id="future-heading">{c.future}</h2><p>{c.futureBody}</p></div>
            <EmpowermentPathway />
          </div>
        </section>
    </>
  );
  return status === "ready"
    ? <AppShell><div className="px-4 py-8 lg:px-10">{content}</div></AppShell>
    : <LandingFrame active="/resources">{content}</LandingFrame>;
}
