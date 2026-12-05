"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { QuickExit } from "@/components/shared/QuickExit";
import { Button } from "@/components/ui/Button";
import { DemoSignIn } from "@/features/auth/DemoSignIn";
import { LockScreen } from "@/features/privacy-mode/LockScreen";
import { PrivacyProvider, usePrivacy } from "@/features/privacy-mode/PrivacyContext";
import { useIdleLock } from "@/features/privacy-mode/useIdleLock";
import { useAuth } from "@/lib/auth/AuthContext";
import { useI18n, type Key } from "@/lib/i18n";

const NAV: { href: string; label: Key }[] = [
  { href: "/home", label: "nav.home" },
  { href: "/assistant", label: "nav.guidance" },
  { href: "/evidence", label: "nav.evidence" },
  { href: "/support", label: "nav.support" },
  { href: "/safety-plan", label: "nav.safetyPlan" },
  { href: "/privacy", label: "nav.privacy" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const { t } = useI18n();
  if (status === "loading") return <main className="grid min-h-dvh place-items-center text-muted">{t("common.loading")}</main>;
  if (status === "signedOut") return <DemoSignIn />;
  if (status === "locked") return <LockScreen />; // children are NOT rendered: their data leaves memory
  return <PrivacyProvider><Frame>{children}</Frame></PrivacyProvider>;
}

function Frame({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { me, signOut, lock } = useAuth();
  const { settings } = usePrivacy();
  const path = usePathname();
  const isChat = path === "/support/chat" || path.startsWith("/support/chat/");
  useIdleLock(settings?.idle_lock_minutes ?? null, !!settings?.pin_set, () => void lock().catch(() => {}));

  return (
    <div className="flex h-dvh flex-col bg-background">
      <a href="#galini-main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-20 focus:rounded-control focus:bg-surface focus:px-4 focus:py-3 focus:text-brand">
        {t("nav.skip")}
      </a>
      <header className="shrink-0 border-b border-line bg-surface">
        <div className="mx-auto grid max-w-screen-2xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-gutter py-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="min-w-0">
            <p className="border-l-2 border-brand pl-2 text-2xl font-semibold leading-none tracking-tight text-brand">{t("app.name")}</p>
            <p className="mt-1 truncate pl-2.5 text-xs text-muted">{t("shell.signedInAs", { alias: me?.alias ?? "" })}</p>
          </div>
          <QuickExit />
          <div className="col-span-2 flex flex-wrap items-center gap-2 lg:col-span-1">
            <LanguageSwitcher />
            {settings?.pin_set && (
              <Button type="button" variant="secondary" onClick={() => void lock().catch(() => {})} title={t("shell.lockHint")}>
                {t("shell.lock")}
              </Button>
            )}
            <Button type="button" variant="quiet" onClick={signOut}>{t("shell.signOut")}</Button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex min-h-0 w-full max-w-screen-2xl flex-1 flex-col lg:grid lg:grid-cols-[12.5rem_minmax(0,1fr)]">
        <nav aria-label={t("nav.label")} className="grid shrink-0 grid-cols-3 gap-1.5 border-b border-line bg-surface p-2 sm:grid-cols-6 sm:px-6 lg:flex lg:min-h-0 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-4">
          {NAV.map((n) => {
            const active = path === n.href || path.startsWith(`${n.href}/`);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                className={`flex min-h-control min-w-0 items-center justify-center rounded-control border px-1.5 py-1.5 text-center text-sm leading-tight [overflow-wrap:anywhere] lg:justify-start lg:px-3 lg:text-left ${active ? "border-brand bg-brand-soft font-semibold text-brand" : "border-transparent text-muted hover:bg-surface-subtle hover:text-ink"}`}>
                {t(n.label)}
              </Link>
            );
          })}
        </nav>
        <main id="galini-main" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          {isChat ? children : <div className="mx-auto w-full max-w-6xl px-gutter py-6 sm:px-6 lg:px-8">{children}</div>}
        </main>
      </div>
    </div>
  );
}
