"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { landingCopy } from "@/lib/landing/copy";
import { LandingFrame } from "./LandingFrame";
import { Icon } from "./LandingIcons";
import s from "./landing.module.css";

export function SafetyPrivacy() {
  const { lang, t } = useI18n();
  const c = landingCopy[lang];
  return (
    <LandingFrame active="/safety-privacy">
        <section id="privacy" className={`${s.wrap} ${s.section} ${s.campaign}`} aria-labelledby="campaign-heading">
          <div className={s.campaignMessage}>
            <h1 id="campaign-heading">{c.privacy}</h1><p>{c.campaignBody}</p>
          </div>
          <div className={s.campaignDetails}>
            <article><span className={s.iconTile}><Icon name="shield" /></span><h3>{c.privacy}</h3><p>{c.privacyBody}</p><Link className={s.textLink} href="/safety">{t("public.safety")}<Icon name="arrow" size={15} /></Link></article>
            <article id="digital-safety"><span className={s.iconTile}><Icon name="screen" /></span><h3>{c.online}</h3><p>{c.onlineBody}</p><p className="product-note">{c.onlineTip}</p><Link className={s.textLink} href="/safety-plan">{c.plan}<Icon name="arrow" size={15} /></Link><small>{c.signInRequired}</small></article>
          </div>
        </section>
    </LandingFrame>
  );
}
