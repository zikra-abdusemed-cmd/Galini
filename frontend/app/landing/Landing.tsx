"use client";

import Image from "next/image";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { solutionCopy } from "@/lib/landing/solution";
import { landingCopy } from "@/lib/landing/copy";
import { LandingFrame } from "./LandingFrame";
import s from "./landing.module.css";

export function Landing() {
  const { lang, t } = useI18n();
  const c = landingCopy[lang];
  const solution = solutionCopy[lang];
  const tools = [
    { title: t("nav.guidance"), description: solution.guidance },
    { title: t("nav.evidence"), description: solution.evidence, account: true },
    { title: t("nav.support"), description: solution.support },
    { title: t("chat.title"), description: solution.chat, account: true },
  ];

  return (
    <LandingFrame home>
      <section className={s.homeHero} aria-labelledby="hero-heading">
        <div className={s.heroArtwork}>
          <Image className={s.homeArt} src="/landing/meadow.webp" alt="" width={1672} height={941} unoptimized priority />
        </div>
        <div className={`${s.wrap} ${s.homeIntro}`}>
          <h1 id="hero-heading"><span key={lang} className={s.headlineReveal}>{c.homeTitle}</span></h1>
          <p className={s.heroIntro}>{c.intro}</p>
          <div className={s.actions}>
            <Link href="/guidance" className={s.primary}>{t("nav.getGuidance")}</Link>
            <Link id="find-support" href="/support-directory" className={s.secondary}>{t("nav.findSupport")}</Link>
          </div>
          <p className={s.guest}>{c.noAccount}</p>
          <Link id="emergency-help" href="/emergency" className={s.emergency}>{t("nav.emergency")}</Link>
        </div>
      </section>
      <section className={`${s.wrap} ${s.homeSolution}`} aria-labelledby="solution-heading">
        <div className={s.solutionIntro}>
          <h2 id="solution-heading">{solution.heading}</h2>
          <p>{solution.intro}</p>
          {lang !== "en" && <small>{c.review}</small>}
        </div>
        <ul className={s.solutionGrid}>
          {tools.map(({ title, description, account }) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{description}</p>
              {account && <small>{c.signInRequired}</small>}
            </li>
          ))}
        </ul>
        <Link href="/demo" className={s.textLink}>{c.demo} <span aria-hidden="true">→</span></Link>
      </section>
      <section id="about" className={`${s.wrap} ${s.homeAbout}`} aria-labelledby="about-heading">
        <h2 id="about-heading">{c.about}</h2>
        <p>{c.aboutBody}</p>
        <Link href="/safety-privacy" className={s.textLink}>{c.privacy} <span aria-hidden="true">→</span></Link>
      </section>
    </LandingFrame>
  );
}
