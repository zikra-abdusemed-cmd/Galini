"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { QuickExitButton } from "@/components/layout/QuickExit";
import { EmpowermentPathway } from "@/components/shared/EmpowermentPathway";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { ProfessionalEntryLink } from "@/components/shared/ProfessionalEntryLink";
import { useAuth } from "@/lib/auth/AuthContext";
import { roleHome } from "@/lib/auth/roles";
import { LANGS, useI18n } from "@/lib/i18n";
import { landingCopy } from "@/lib/landing/copy";
import { education, statMessages } from "@/lib/landing/messages";
import { learning, statistics, topics } from "@/lib/landing/research";
import s from "./landing.module.css";
import ProductShowcase from "./showcase/ProductShowcase";
import { landingSections, useLandingNavigation } from "./useLandingNavigation";

const paths = {
  arrow: "M4 12h15m-6-6 6 6-6 6", down: "M12 4v15m-6-6 6 6 6-6", external: "M6 18 18 6M8 6h10v10",
  shield: "M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Zm-3-10 2 2 4-4",
  book: "M12 21V6m0 0C9 3 5 4 3 5v14c3-1 6-1 9 2 3-3 6-3 9-2V5c-2-1-6-2-9 1Z",
  people: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-4M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-4a4 4 0 0 1 0 8",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zm7 4v3",
  list: "M8 6h12M8 12h12m-12 6h12M4 6h.01M4 12h.01M4 18h.01",
  heart: "M20.8 5.6c-2.4-2.5-6.2-1.4-8.8 1-2.6-2.4-6.4-3.5-8.8-1C-1 10 6 16 12 21c6-5 13-11 8.8-15.4Z",
  screen: "M3 4h18v13H3zm6 17h6m-3-4v4",
  home: "M3 11 12 3l9 8M6 10v11h12V10",
  close: "m6 6 12 12M18 6 6 18",
  message: "M21 4H3v13h4v4l5-4h9z", wallet: "M3 6h17v13H3zm0 2 14-5v3m-2 5h5v4h-5z",
  health: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
} satisfies Record<string, string>;
type IconName = keyof typeof paths;
function Icon({ name, size = 19 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
const topicIcons = {
  physical: "shield", emotional: "message", sexual: "heart", economic: "wallet",
  control: "lock", digital: "screen", domestic: "home", evidence: "book",
  support: "people", autonomy: "heart", safety: "shield", health: "health",
} satisfies Record<(typeof topics)[number], IconName>;

function CTA({ href, children, id, secondary = false }: { href: string; children: ReactNode; id?: string; secondary?: boolean }) {
  return <Link id={id} href={href} className={secondary ? s.secondary : s.primary}>{children}<Icon name="arrow" /></Link>;
}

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

export function Landing() {
  const page = useRef<HTMLDivElement>(null);
  const activeSection = useLandingNavigation(page);
  const { lang, t } = useI18n();
  const { me, status } = useAuth();
  const c = landingCopy[lang];
  const links = [
    { href: "/guidance", title: t("nav.getGuidance"), detail: c.guide, icon: "book" },
    { href: "/support-directory", title: t("nav.findSupport"), detail: c.support, icon: "people" },
    { href: "/evidence", title: t("nav.evidence"), detail: c.vault, icon: "lock" },
    { href: "/safety-plan", title: c.plan, detail: c.planDescription, icon: "list" },
  ] as const;
  return (
    <div className={s.landing} id="top" ref={page}>
      <a className={s.skip} href="#main-content">{c.skip}</a>
      <header className={s.header}>
        <div className={s.headerInner}>
          <Link href="/" className={s.brand}><Image src="/landing/galini-wordmark.webp" alt="Galini" width={120} height={37} unoptimized priority /></Link>
          <nav className={s.mainNav} aria-label={t("nav.label")}>
            {landingSections.map((id) => <a key={id} href={`#${id}`} aria-current={activeSection === id ? "location" : undefined}>{c[id]}</a>)}
          </nav>
          <div className={s.headerActions}>
            <LanguageSwitcher />
            <QuickExitButton />
            {status === "ready" && me ? (
              <Link href={roleHome(me.role)} className={s.headerSignIn}>{t("nav.openApp")}</Link>
            ) : (
              <>
                <Link href="/login" className={s.headerSignIn}>{t("auth.signIn")}</Link>
                <Link href="/register" className={s.headerRegister}>{t("auth.createOne")}</Link>
              </>
            )}
            <ProfessionalEntryLink className={s.headerProfessional} />
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        <section className={s.hero} aria-labelledby="hero-heading">
          <div className={s.heroContent}>
            <p className={s.label}><span aria-hidden="true" />{c.motto}</p>
            <h1 id="hero-heading">{c.hero}<br /><em>{c.heroAccent}</em></h1>
            <p className={s.heroIntro}>{c.intro}</p>
            <div className={s.actions}><CTA href="/guidance">{t("nav.getGuidance")}</CTA><CTA id="find-support" href="/support-directory" secondary>{t("nav.findSupport")}</CTA></div>
            <p className={s.guest}><Icon name="shield" size={17} />{c.guest}</p>
            <Link id="emergency-help" href="/emergency" className={s.emergency}>{t("nav.emergency")}<Icon name="external" size={15} /></Link>
          </div>
          <div className={s.meadow}><Image src="/landing/meadow.webp" alt="" width={1672} height={941} unoptimized priority /><div className={s.heroScrim} /></div>
          <a className={s.explore} href="#tools" aria-label={c.tools}><Icon name="down" size={19} /></a>
        </section>
        <section id="tools" className={s.tools} aria-labelledby="tools-heading">
          <div className={s.wrap}>
            <div className={s.sectionIntro}><p className={s.label}>{c.tools}</p><h2 id="tools-heading">{c.toolTitle}</h2><p>{c.toolIntro}</p></div>
            <div className={s.entryGrid}>
              {links.slice(0, 2).map((item) => <article className={s.entry} data-entry-trace key={item.href}>
                <div className={s.entryMeta}><span className={s.iconTile}><Icon name={item.icon} size={23} /></span><span>{c.noAccount}</span></div>
                <h3><Link className={s.entryLink} href={item.href}>{item.title}<Icon name="arrow" /></Link></h3>
                <p>{item.detail}</p>
              </article>)}
            </div>
            <div className={s.accountGrid}>
              {links.slice(2).map((item, i) => <article className={s.accountTool} key={item.href}>
                <span className={s.iconTile}><Icon name={item.icon} /></span>
                <div><small id={`account-requirement-${i}`}>{c.signInRequired}</small>
                  <h3><Link className={s.textLink} href={item.href} aria-describedby={`account-requirement-${i}`}>{item.title}<Icon name="arrow" size={16} /></Link></h3>
                  <p>{item.detail}</p>
                </div>
              </article>)}
            </div>
            <div className={s.actions}><CTA href="/home">{c.account}</CTA><CTA href="/register" secondary>{c.register}</CTA></div>
          </div>
        </section>
        {lang !== "en" && <p className={s.review}>{c.review}</p>}
        <ProductShowcase />
        <Dashboard />
        <section className={`${s.wrap} ${s.section}`} aria-labelledby="education-heading">
          <div className={s.sectionIntro}><p className={s.label}>{c.education}</p><h2 id="education-heading">{c.educationTitle}</h2><p>{c.educationIntro}</p></div>
          <div className={s.topicGrid}>{topics.map((id) => {
            const [name, description] = education[lang][id];
            const href = id === "support" || id === "health" ? "/support-directory" : id === "digital" ? "#digital-safety" : "/guidance";
            return <details className={s.topic} key={id}><summary><span className={s.iconTile}><Icon name={topicIcons[id]} /></span><span>{name}</span><DisclosureMark /></summary><div><p>{description}</p><Link className={s.textLink} href={href}>{href === "/support-directory" ? t("nav.findSupport") : href === "#digital-safety" ? c.online : t("nav.getGuidance")}<Icon name="arrow" size={15} /></Link></div></details>;
          })}</div>
        </section>
        <section id="privacy" className={`${s.wrap} ${s.section} ${s.campaign}`} aria-labelledby="campaign-heading">
          <div className={s.campaignMessage}>
            <p className={s.label}>{c.campaign}</p><h2 id="campaign-heading">{c.campaignTitle}</h2><p>{c.campaignBody}</p>
            <div className={s.actions}><CTA href="/guidance">{t("nav.getGuidance")}</CTA><CTA href="#digital-safety" secondary>{c.online}</CTA><Link className={s.textLink} href="/support-directory">{t("nav.findSupport")}<Icon name="arrow" size={15} /></Link></div>
          </div>
          <div className={s.campaignDetails} data-privacy-reading>
            <span className={s.readingMarker} aria-hidden="true" />
            <article><span className={s.iconTile}><Icon name="shield" /></span><h3>{c.privacy}</h3><p>{c.privacyBody}</p><Link className={s.textLink} href="/safety">{t("public.safety")}<Icon name="arrow" size={15} /></Link></article>
            <article id="digital-safety"><span className={s.iconTile}><Icon name="screen" /></span><h3>{c.online}</h3><p>{c.onlineBody}</p><p>{c.onlineTip}</p><Link className={s.textLink} href="/safety-plan">{c.plan}<Icon name="arrow" size={15} /></Link><small>{c.signInRequired}</small></article>
          </div>
        </section>
        <section className={s.future} aria-labelledby="future-heading">
          <div className={`${s.wrap} ${s.futureInner}`}>
            <div><p className={s.label}>{c.pathway}</p><h2 id="future-heading">{c.future}</h2><p>{c.futureBody}</p></div>
            <EmpowermentPathway />
          </div>
        </section>
        <section id="learning" className={`${s.wrap} ${s.section}`} aria-labelledby="learning-heading">
          <div className={s.sectionIntro}><p className={s.label}>{c.learning}</p><h2 id="learning-heading">{c.learningTitle}</h2><p>{c.learningNote}</p></div>
          <div className={s.resourceGrid}>{learning.map((item) => <article className={s.tool} key={item.id}><span className={s.iconTile}><Icon name="book" size={23} /></span><h3 lang="en">{item.name}</h3><p>{c[item.id]}</p><External href={item.url}>{item.name}</External><small>{c.checked} <time dateTime={item.checked}>{item.checked}</time></small></article>)}</div>
        </section>
        <section className={s.about} aria-labelledby="about-heading"><div className={`${s.wrap} ${s.futureInner}`}><div><p className={s.label}>{c.about}</p><h2 id="about-heading">{c.aboutTitle}</h2><p>{c.aboutBody}</p></div><div><h3>{c.languages}</h3><ul className={s.languageList}>{LANGS.map((language) => <li key={language.code} lang={language.code}>{language.label}</li>)}</ul><LanguageSwitcher /></div></div></section>
        <section className={s.end}><div><p className={s.label}>{c.motto}</p><h2>{c.end}</h2><div className={s.actions}><CTA href="/guidance">{t("nav.getGuidance")}</CTA><CTA href="/support-directory" secondary>{t("nav.findSupport")}</CTA></div></div></section>
      </main>
      <footer className={s.footer}><div className={s.footerArtwork}><Image src="/landing/meadow-footer.webp" alt="" width={1672} height={941} unoptimized /></div><div className={s.wrap}><Link href="#top" className={s.brand}><Image src="/landing/galini-wordmark.webp" alt="Galini" width={104} height={32} unoptimized /></Link><nav aria-label={t("nav.label")}><Link href="/emergency" className={s.emergency}>{t("nav.emergency")}</Link><Link href="/safety">{t("public.safety")}</Link><Link href="/login">{t("auth.signIn")}</Link></nav><QuickExitButton /></div></footer>
    </div>
  );
}
