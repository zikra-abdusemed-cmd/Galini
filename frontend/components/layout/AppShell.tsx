"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { QuickExit } from "@/components/shared/QuickExit";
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
  useIdleLock(settings?.idle_lock_minutes ?? null, !!settings?.pin_set, () => void lock().catch(() => {}));

  return (
    <div className="flex h-dvh flex-col">
      <header className="border-b border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
          <div className="min-w-0">
            <p className="font-semibold leading-tight">{t("app.name")}</p>
            <p className="truncate text-xs text-muted">{t("shell.signedInAs", { alias: me?.alias ?? "" })}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <LanguageSwitcher />
            {settings?.pin_set && (
              <button onClick={() => void lock().catch(() => {})} title={t("shell.lockHint")} className="min-h-11 whitespace-nowrap rounded-xl border border-line bg-surface px-2.5 text-sm font-medium hover:bg-pink-50">
                {t("shell.lock")}
              </button>
            )}
            <button onClick={signOut} className="min-h-11 whitespace-nowrap rounded-xl px-2 text-sm text-pink-600 hover:bg-pink-50">{t("shell.signOut")}</button>
            <QuickExit />
          </div>
        </div>
        <nav aria-label={t("nav.label")} className="flex gap-1 overflow-x-auto px-3">
          {NAV.map((n) => {
            const active = path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                className={`min-h-11 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm ${active ? "border-pink-600 font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                {t(n.label)}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
