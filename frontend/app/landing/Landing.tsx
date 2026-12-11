"use client";

import Image from "next/image";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { landingCopy } from "@/lib/landing/copy";
import { LandingFrame } from "./LandingFrame";
import s from "./landing.module.css";

export function Landing() {
  const { lang, t } = useI18n();
  const c = landingCopy[lang];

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
      <section id="about" className={`${s.wrap} ${s.homeAbout}`} aria-labelledby="about-heading">
        <h2 id="about-heading">{c.about}</h2>
        <p>{c.aboutBody}</p>
      </section>
    </LandingFrame>
  );
}
