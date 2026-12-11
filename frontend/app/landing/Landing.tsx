"use client";

import Image from "next/image";
import Link from "next/link";
import { ResourceReveal } from "@/components/ui/ResourceReveal";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { solutionCopy } from "@/lib/landing/solution";
import { landingCopy } from "@/lib/landing/copy";
import { LandingFrame } from "./LandingFrame";
import s from "./landing.module.css";

export function Landing() {
  const { lang, t } = useI18n();
  const c = landingCopy[lang];
  const solution = solutionCopy[lang];
  const [guestOnly, setGuestOnly] = useState(false);
  const tools = [
    { href: "/guidance", title: t("nav.guidance"), description: solution.guidance },
    { href: "/support-directory", title: t("nav.support"), description: solution.support },
    { href: "/login", title: t("nav.evidence"), description: solution.evidence, account: true },
    { href: "/login", title: t("chat.title"), description: solution.chat, account: true },
  ];
  const visibleTools = guestOnly ? tools.filter((tool) => !tool.account) : tools;

  return (
    <LandingFrame home>
      <section className={s.homeHero} aria-labelledby="hero-heading">
        <div className={`${s.wrap} ${s.homeIntro}`}>
          <div className={s.heroCopy}>
            <h1 id="hero-heading">
              {c.homeTitle}
            </h1>
            <p className={s.heroIntro}>{c.intro}</p>
            <div className={s.actions}>
              <Link href="/guidance" className={s.primary}>{t("nav.getGuidance")}</Link>
              <Link id="find-support" href="/support-directory" className={s.secondary}>{t("nav.findSupport")}</Link>
            </div>
            <p className={s.guest}>{c.noAccount}</p>
            <Link id="emergency-help" href="/emergency" className={s.emergency}>{t("nav.emergency")}</Link>
          </div>
        </div>
        <div className={s.heroArtwork}>
          <Image
            className={s.homeArt}
            src="/landing/meadow.webp"
            alt=""
            width={1672}
            height={941}
            unoptimized
            priority
          />
        </div>
        <a href="#tools" className={s.exploreTools}>
          <ArrowDown size={18} aria-hidden="true" />
          {solution.heading}
        </a>
      </section>

      <section className={s.situation} aria-labelledby="situation-heading">
        <div className={s.wrap}>
          <div className={s.situationCopy}>
            <h2 id="situation-heading">{c.online}</h2>
            <p>{c.onlineBody}</p>
          </div>
          <ResourceReveal className={s.situationNote}><p>{c.onlineTip}</p></ResourceReveal>
        </div>
      </section>

      <section id="tools" tabIndex={-1} className={`${s.wrap} ${s.homeSolution}`} aria-labelledby="solution-heading">
        <div className={s.solutionIntro}>
          <h2 id="solution-heading">{solution.heading}</h2>
          <p>{solution.intro}</p>
          {lang !== "en" && <small>{c.review}</small>}
        </div>
        <div className={s.solutionBody}>
          <label className={s.accessFilter}>
            <input type="checkbox" checked={guestOnly} onChange={(event) => setGuestOnly(event.target.checked)} aria-controls="landing-tools" />
            {c.noAccount}
          </label>
          <ol id="landing-tools" className={s.solutionList}>
            {visibleTools.map(({ href, title, description, account }) => (
              <li key={title}>
                <ResourceReveal className={s.rowEdge}>
                  <Link href={href}>
                    <h3>{title}<ArrowRight size={16} aria-hidden="true" /></h3>
                    <p>{description}</p>
                    {account ? <small>{c.signInRequired}</small> : null}
                  </Link>
                </ResourceReveal>
              </li>
            ))}
          </ol>
          <Link href="/demo" className={s.textLink}>{c.demo}</Link>
        </div>
      </section>

      <section id="about" className={s.homeAbout} aria-labelledby="about-heading">
        <div className={`${s.wrap} ${s.aboutLayout}`}>
          <blockquote>
            <h2 id="about-heading">{c.campaignTitle}</h2>
            <p>{c.campaignBody}</p>
          </blockquote>
          <div className={s.aboutAside}>
            <p>{c.aboutBody}</p>
            <p>{c.privacyBody}</p>
            <Link href="/safety-privacy" className={s.textLink}>{c.privacy}</Link>
          </div>
        </div>
      </section>
    </LandingFrame>
  );
}
