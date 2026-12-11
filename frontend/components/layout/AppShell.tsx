"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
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
  if (status === "pendingVerification") return <PendingVerification />;
  if (status === "locked") return <LockScreen />; // children are NOT rendered: their data leaves memory
  return <PrivacyProvider><Frame>{children}</Frame></PrivacyProvider>;
}

function PendingVerification() {
  const { me, signOut } = useAuth();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function resend() {
    if (!me?.email) return;
    try {
      const { api } = await import("@/lib/api");
      await api("/api/v1/auth/resend-verification", { method: "POST", body: JSON.stringify({ email: me.email }) });
      setSent(true); setError("");
    } catch { setError("The request could not be completed. Please try again shortly."); }
  }
  return <main className="mx-auto max-w-xl px-5 py-14"><h1 className="font-display text-3xl">Verify your email</h1>
    <p className="mt-4">Check {me?.email} for a verification link. Protected account features remain unavailable until verification.</p>
    {sent ? <p className="mt-4" role="status">If an unverified account exists for that email, instructions will be sent.</p> : null}
    {error ? <p className="mt-4 text-danger" role="alert">{error}</p> : null}
    <button className="mt-5 rounded-xl bg-pink-700 px-4 py-3 text-white" onClick={() => void resend()}>Resend verification email</button>
    <div className="mt-6 flex gap-4 text-sm"><a className="underline" href="/guidance">Get Guidance</a><a className="underline" href="/support-directory">Find Support</a><a className="underline" href="/emergency">Emergency</a></div>
    <button className="mt-6 text-sm underline" onClick={() => void signOut()}>Sign out</button>
  </main>;
}

function Frame({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { me, signOut, lock } = useAuth();
  const { settings } = usePrivacy();
  const path = usePathname();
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
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`);

  return (
    <div className="flex h-dvh">
      {/* Desktop: a quiet sidebar keeps the six areas visible without competing with page content. */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-beige-50 lg:flex">
        <div className="px-6 pb-6 pt-7">
          <p className="font-display text-2xl font-semibold tracking-tight text-pink-700">{t("app.name")}</p>
          <p className="mt-1 text-xs leading-5 text-muted">{t("app.tagline")}</p>
        </div>
        <nav aria-label={t("nav.label")} className="flex-1 px-3">
          <ul className="grid gap-0.5">
            {NAV.map((n) => {
              const active = isActive(n.href);
              return (
                <li key={n.href}>
                  <Link href={n.href} aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center rounded-lg border-l-2 px-3 text-sm transition-colors ${active ? "border-pink-600 bg-surface font-semibold text-ink" : "border-transparent text-muted hover:bg-surface hover:text-ink"}`}>
                    {t(n.label)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="grid gap-2 border-t border-line px-5 py-5">
          <p className="truncate text-xs text-muted">{t("shell.signedInAs", { alias: me?.alias ?? "" })}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <LanguageSwitcher />
            {lockButton}
            {signOutButton}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-line bg-surface">
          <div className="flex items-center justify-between gap-3 px-4 py-2 lg:justify-end lg:px-10">
            <div className="min-w-0 lg:hidden">
              <p className="font-display text-lg font-semibold leading-tight text-pink-700">{t("app.name")}</p>
              <p className="truncate text-xs text-muted">{t("shell.signedInAs", { alias: me?.alias ?? "" })}</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <span className="contents lg:hidden">
                <LanguageSwitcher />
                {lockButton}
                {signOutButton}
              </span>
              <QuickExit />
            </div>
          </div>
          <nav aria-label={t("nav.label")} className="flex gap-1 overflow-x-auto px-2 lg:hidden">
            {NAV.map((n) => {
              const active = isActive(n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                  className={`min-h-11 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition-colors ${active ? "border-pink-600 font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                  {t(n.label)}
                </Link>
              );
            })}
          </nav>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
