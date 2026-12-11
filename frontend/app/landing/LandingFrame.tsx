"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { QuickExitButton } from "@/components/layout/QuickExit";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { ProfessionalEntryLink } from "@/components/shared/ProfessionalEntryLink";
import { useAuth } from "@/lib/auth/AuthContext";
import { roleHome } from "@/lib/auth/roles";
import { useI18n } from "@/lib/i18n";
import { landingCopy } from "@/lib/landing/copy";
import s from "./landing.module.css";

export function LandingFrame({ active, children }: { active?: string; children: ReactNode }) {
  const { lang, t } = useI18n();
  const { me, status } = useAuth();
  const c = landingCopy[lang];
  const links = [
    { href: "/resources", label: c.resourcesTitle },
    { href: "/safety-privacy", label: c.privacy },
    { href: "/demo", label: c.demo },
  ];

  return (
    <div className={s.landing}>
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
        <div className={s.wrap}>
          <p>{c.aboutBody}</p>
          <nav aria-label={t("nav.label")}>
            <ProfessionalEntryLink />
          </nav>
        </div>
      </footer>
    </div>
  );
}
