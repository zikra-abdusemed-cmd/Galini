"use client";
import { Wordmark } from "@/components/shared/Wordmark";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { QuickExit } from "@/components/shared/QuickExit";
import { professionalHref } from "@/components/shared/ProfessionalEntryLink";
import { DemoSignIn } from "@/features/auth/DemoSignIn";
import { applications } from "@/features/professional-applications/api";
import { LockScreen } from "@/features/privacy-mode/LockScreen";
import { PrivacyProvider, usePrivacy } from "@/features/privacy-mode/PrivacyContext";
import { useIdleLock } from "@/features/privacy-mode/useIdleLock";
import { chatApi } from "@/lib/api/chat";
import { useAuth } from "@/lib/auth/AuthContext";
import { useI18n, type Key } from "@/lib/i18n";
import type { Role } from "@/types/chat";

const NAV: { href: string; label: Key }[] = [
  { href: "/home", label: "nav.home" },
  { href: "/assistant", label: "nav.guidance" },
  { href: "/evidence", label: "nav.evidence" },
  { href: "/support", label: "nav.support" },
  { href: "/resources", label: "nav.resources" },
  { href: "/safety-plan", label: "nav.safetyPlan" },
  { href: "/privacy", label: "nav.privacy" },
];

const PRO_DASHBOARDS: Partial<Record<Role, string>> = {
  lawyer: "/lawyer/dashboard",
  psychologist: "/psychologist/dashboard",
  counselor: "/counsellor/dashboard",
};
const PRO_ROLES: Role[] = ["lawyer", "psychologist", "counselor", "therapist"];

export function navigationFor(me: { role: Role; verified?: boolean; is_demo?: boolean } | null): { href: string; label: Key }[] {
  if (!me) return NAV;
  if (me.role === "admin") return [{ href: "/admin", label: "admin.title" }, { href: "/resources", label: "nav.resources" }];
  const dash = PRO_DASHBOARDS[me.role];
  if (me.role === "therapist" && me.verified) {
    // Chat-only professional: no dashboard, consultations, or survivor tools.
    return [
      { href: "/support/chat", label: "nav.messages" },
      { href: "/resources", label: "nav.resources" },
      { href: "/privacy", label: "nav.privacy" },
    ];
  }
  if (dash && me.verified) {
    return [
      { href: dash, label: "dash.title" },
      { href: `${dash}#assigned-title`, label: "dash.assigned" },
      { href: "/support/chat", label: "nav.messages" },
      { href: "/resources", label: "nav.resources" },
      { href: `${dash}#profile-title`, label: "dash.profile" },
    ];
  }
  const nav = [...NAV, { href: "/support/chat", label: "nav.messages" as Key }];
  if (!me.is_demo) {
    nav.push({ href: professionalHref(me, "ready"), label: "nav.becomeProfessional" });
  }
  return nav;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const { t } = useI18n();
  if (status === "loading") return <main className="galini-product grid min-h-dvh place-items-center text-muted">{t("common.loading")}</main>;
  if (status === "signedOut") return <DemoSignIn />;
  if (status === "locked") return <LockScreen />; // children are NOT rendered: their data leaves memory
  return <PrivacyProvider><Frame>{children}</Frame></PrivacyProvider>;
}

function Frame({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { me, signOut, lock, status } = useAuth();
  const { settings } = usePrivacy();
  const path = usePathname();
  const navigation = navigationFor(me);
  const canChat = !!me && (me.role === "survivor" || (PRO_ROLES.includes(me.role) && me.verified));
  const [unread, setUnread] = useState(0);
  const [appPending, setAppPending] = useState(false);

  useEffect(() => {
    if (!canChat) return;
    let alive = true;
    chatApi.conversations()
      .then((list) => { if (alive) setUnread(list.reduce((n, c) => n + (c.unread_count || 0), 0)); })
      .catch(() => {});
    return () => { alive = false; };
  }, [canChat, path]);

  useEffect(() => {
    if (!me || me.is_demo || me.role === "admin" || (PRO_ROLES.includes(me.role) && me.verified)) return;
    let alive = true;
    applications.mine()
      .then((app) => { if (alive) setAppPending(app?.status === "pending"); })
      .catch(() => {});
    return () => { alive = false; };
  }, [me]);

  useIdleLock(settings?.idle_lock_minutes ?? null, !!settings?.pin_set, () => void lock().catch(() => {}));

  const lockButton = settings?.pin_set && (
    <button onClick={() => void lock().catch(() => {})} title={t("shell.lockHint")}
      className="min-h-11 whitespace-nowrap rounded-xl border border-line bg-surface px-3 text-sm font-medium transition-colors hover:bg-pink-50">
      {t("shell.lock")}
    </button>
  );
  const signOutButton = (
    <button onClick={signOut} className="min-h-11 whitespace-nowrap rounded-xl px-3 text-sm text-pink-700 transition-colors hover:bg-pink-50">
      {t("shell.signOut")}
    </button>
  );
  const isActive = (href: string) => {
    if (href.includes("#")) return false;
    const base = href.split("#")[0];
    return path === base || path.startsWith(`${base}/`);
  };
  const proHref = me && !me.is_demo ? professionalHref(me, status) : null;
  const badge = (n: { href: string; label: Key }) => (
    <>
      {t(n.label)}
      {n.href === "/support/chat" && unread > 0 && (
        <span aria-label={t("chat.unread", { n: unread })} className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-pink-600 px-1.5 text-[11px] font-semibold text-white">{unread > 99 ? "99+" : unread}</span>
      )}
      {n.href === proHref && appPending && (
        <span className="ml-2 rounded-full bg-amber-100 px-1.5 text-[11px] font-medium text-amber-800">{t("professional.pending")}</span>
      )}
    </>
  );

  return (
    <div className="galini-product flex h-dvh">
      {/* Desktop: a quiet sidebar keeps the six areas visible without competing with page content. */}
      <aside className="product-paper hidden w-60 shrink-0 flex-col overflow-y-auto border-r border-line lg:flex">
        <div className="px-6 pb-6 pt-7">
          <p className="font-display text-2xl font-semibold tracking-tight text-pink-700"><Wordmark label={t("app.name")} /></p>
          <p className="mt-1 text-xs leading-5 text-muted">{t("app.tagline")}</p>
        </div>
        <nav aria-label={t("nav.label")} className="flex-1 px-3">
          <ul className="grid gap-0.5">
            {navigation.map((n) => {
              const active = isActive(n.href);
              return (
                <li key={n.href}>
                  <Link href={n.href} aria-current={active ? "page" : undefined}
                    className={`product-nav-link flex w-full border-l-2 text-sm ${active ? "border-pink-700 font-semibold text-ink" : "border-transparent text-muted hover:bg-surface hover:text-ink"}`}>
                    {badge(n)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="grid gap-2 border-t border-line px-5 py-5">
          <p className="truncate text-xs text-muted">{t("shell.signedInAs", { alias: me?.alias ?? "" })}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {lockButton}
            {signOutButton}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="product-chrome border-b border-line">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 lg:justify-end lg:px-10">
            <div className="min-w-0 lg:hidden">
              <p className="font-display text-lg font-semibold leading-tight text-pink-700"><Wordmark label={t("app.name")} /></p>
              <p className="truncate text-xs text-muted">{t("shell.signedInAs", { alias: me?.alias ?? "" })}</p>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <LanguageSwitcher />
              <span className="contents lg:hidden">
                {lockButton}
                {signOutButton}
              </span>
              <QuickExit />
            </div>
          </div>
          <p className="px-3 pb-1 text-xs text-muted lg:px-10 lg:text-end">{t("public.exitLimits")}</p>
          <nav aria-label={t("nav.label")} className="flex gap-1 overflow-x-auto px-2 py-1 lg:hidden">
            {navigation.map((n) => {
              const active = isActive(n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                  className={`product-nav-link shrink-0 whitespace-nowrap border-b-2 text-sm ${active ? "border-pink-600 font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                  {badge(n)}
                </Link>
              );
            })}
          </nav>
        </header>
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
