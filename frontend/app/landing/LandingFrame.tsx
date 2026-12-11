"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ResourceReveal } from "@/components/ui/ResourceReveal";
import { QuickExitButton } from "@/components/layout/QuickExit";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { ProfessionalEntryLink } from "@/components/shared/ProfessionalEntryLink";
import { useAuth } from "@/lib/auth/AuthContext";
import { roleHome } from "@/lib/auth/roles";
import { useI18n } from "@/lib/i18n";
import { landingCopy } from "@/lib/landing/copy";
import s from "./landing.module.css";

export function LandingFrame({ active, children, home = false }: { active?: string; children: ReactNode; home?: boolean }) {
  const { lang, t } = useI18n();
  const { me, status } = useAuth();
  const c = landingCopy[lang];
  const links = [
    { href: "/resources", label: c.resourcesTitle },
    { href: "/safety-privacy", label: c.privacy },
    { href: "/demo", label: c.demo },
  ];

  return (
    <div className={home ? `${s.landing} ${s.home}` : s.landing}>
      <a className={s.skip} href="#main-content">{c.skip}</a>
      <header className={s.header}>
        <div className={s.headerInner}>
          <Link href="/" className={s.brand}>
            <Image src="/landing/galini-wordmark.webp" alt="Galini" width={120} height={37} unoptimized />
          </Link>
          <nav className={s.mainNav} aria-label={t("nav.label")}>
            {links.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>{label}</Link>
            ))}
          </nav>
          <div className={s.headerActions}>
            <LanguageSwitcher />
            <QuickExitButton />
            {status === "ready" && me ? (
              <Link href={roleHome(me.role)} className={s.headerSignIn}>{t("nav.openApp")}</Link>
            ) : (
              <Link href="/login" className={s.headerSignIn}>{t("auth.signIn")}</Link>
            )}
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>{children}</main>
      <footer className={s.footer}>
        {home ? (
          <ResourceReveal className={s.footerReveal}>
            <Image className={s.footerArt} src="/landing/meadow-footer.webp" alt="" width={1672} height={941} unoptimized />
            <div className={s.footerOverlay}>
              <Link href="/" className={s.brand}>
                <Image src="/landing/galini-wordmark.webp" alt="Galini" width={104} height={32} unoptimized />
              </Link>
              <p>{c.end}</p>
              <div className={s.actions}>
                <Link href="/guidance" className={s.primary}>{t("nav.getGuidance")}</Link>
                <Link href="/support-directory" className={s.secondary}>{t("nav.findSupport")}</Link>
              </div>
              <nav aria-label={t("nav.label")}>
                <Link href="#about">{c.about}</Link>
                <Link href="/resources">{c.resourcesTitle}</Link>
                <Link href="/safety-privacy">{c.privacy}</Link>
                <ProfessionalEntryLink />
              </nav>
            </div>
          </ResourceReveal>
        ) : (
          <div className={s.wrap}>
            <p>{c.aboutBody}</p>
            <nav aria-label={t("nav.label")}><ProfessionalEntryLink /></nav>
          </div>
        )}
      </footer>
    </div>
  );
}
