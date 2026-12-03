"use client";

import { QuickExitButton, quickExit } from "@/components/layout/QuickExit";
import { LockScreen } from "@/components/layout/LockScreen";
import { api, ApiClientError } from "@/lib/api";
import { cn } from "@/lib/cn";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const NAV = [
  { href: "/home", label: "Home" },
  { href: "/assistant", label: "Get Guidance" },
  { href: "/evidence", label: "Evidence Vault" },
  { href: "/support", label: "Find Support" },
  { href: "/safety-plan", label: "Safety Plan" },
  { href: "/privacy", label: "Privacy & Security" },
];

type Me = {
  data: {
    id: string;
    email: string;
    display_name: string | null;
    locked: boolean;
    csrf_token: string;
    has_pin: boolean;
    idle_minutes: number;
  };
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me["data"] | null>(null);
  const [sessionUnavailable, setSessionUnavailable] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && event.shiftKey) quickExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<Me>("/api/v1/auth/me")
      .then((result) => {
        if (!cancelled) {
          setMe(result.data);
          setSessionUnavailable(false);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setMe(null);
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/login");
        } else {
          setSessionUnavailable(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [router, pathname]);

  const sessionId = me?.id;
  const locked = me?.locked;
  const idleMinutes = me?.idle_minutes;
  useEffect(() => {
    if (!sessionId || locked) return;
    const idleMs = Math.max(idleMinutes || 20, 1) * 60 * 1000;
    let last = Date.now();
    const bump = () => {
      last = Date.now();
    };
    const events: Array<keyof WindowEventMap> = ["pointerdown", "keydown", "scroll"];
    events.forEach((name) => window.addEventListener(name, bump, { passive: true }));
    let locking = false;
    const timer = window.setInterval(() => {
      if (locking || Date.now() - last < idleMs) return;
      locking = true;
      void api("/api/v1/privacy/lock", { method: "POST" })
        .then(() => setMe((current) => (current ? { ...current, locked: true } : current)))
        .catch(() => {
          locking = false;
        });
    }, 30_000);
    return () => {
      events.forEach((name) => window.removeEventListener(name, bump));
      window.clearInterval(timer);
    };
  }, [sessionId, locked, idleMinutes]);

  async function logout() {
    await api("/api/v1/auth/logout", { method: "POST" });
    router.replace("/");
  }

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-[color-mix(in_srgb,var(--color-background)_88%,white)] backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/home" className="font-display text-2xl italic text-pink-600">
            Galini
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-3 py-2 text-sm transition-colors duration-200",
                  pathname === item.href ? "bg-pink-50 text-pink-600" : "text-muted hover:text-text",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <QuickExitButton />
            <button
              type="button"
              className="min-h-11 cursor-pointer rounded-full px-3 text-sm lg:hidden"
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              Menu
            </button>
            <button
              type="button"
              onClick={logout}
              className="hidden min-h-11 cursor-pointer rounded-full px-3 text-sm text-muted hover:text-text lg:inline"
            >
              Sign out
            </button>
          </div>
        </div>
        {open ? (
          <nav className="border-t border-border px-4 py-3 lg:hidden" aria-label="Mobile">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="block rounded-xl px-3 py-3 text-sm"
              >
                {item.label}
              </Link>
            ))}
            <button type="button" onClick={logout} className="block w-full px-3 py-3 text-left text-sm">
              Sign out
            </button>
          </nav>
        ) : null}
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-10">
        {me && !me.locked ? children : null}
        {!me ? <p role="status">{sessionUnavailable ? "Unable to verify your session. Reload to try again." : "Checking your session…"}</p> : null}
      </main>
      {me?.locked ? <LockScreen hasPin={me.has_pin} onUnlocked={() => setMe({ ...me, locked: false })} /> : null}
    </div>
  );
}
