"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { authApi } from "@/lib/api/chat";
import { onSessionLocked } from "@/lib/api/client";
import { privacyApi } from "@/lib/api/privacy";
import type { Me } from "@/types/chat";

export type AuthStatus = "loading" | "signedOut" | "locked" | "ready";

interface Ctx {
  status: AuthStatus;
  me: Me | null;
  signedIn: (m: Me) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  lock: (keepalive?: boolean) => Promise<void>;
  unlock: (pin: string) => Promise<void>;
}
const AuthContext = createContext<Ctx | null>(null);

/** Shared session state for every module. Locking unmounts protected pages, which drops their data from memory. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const revision = useRef(0);
  const refreshSequence = useRef(0);
  const mutation = useRef<number | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);

  const refresh = useCallback(async () => {
    if (mutation.current !== null) return;
    const startedAt = revision.current;
    const sequence = ++refreshSequence.current;
    const current = () => startedAt === revision.current && sequence === refreshSequence.current;
    try {
      const m = await authApi.me();
      if (!current()) return;
      setMe(m);
      setStatus(m.locked ? "locked" : "ready");
    } catch {
      if (!current()) return;
      setMe(null);
      setStatus("signedOut");
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const conceal = (next: "locked" | "signedOut" | "loading") => {
      revision.current++;
      if (next !== "locked") setMe(null);
      setStatus((previous) => next === "locked" && previous === "signedOut" ? previous : next);
    };
    onSessionLocked(() => conceal("locked"));
    const bus = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("galini-session-state");
    channel.current = bus;
    if (bus) bus.onmessage = ({ data }) => {
      if (data === "locked" || data === "signedOut") conceal(data);
    };
    const hide = (event: PageTransitionEvent) => {
      if (event.persisted) flushSync(() => conceal("loading"));
    };
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) void refresh();
    };
    const visible = () => {
      if (!bus && document.visibilityState === "visible" && mutation.current === null) {
        conceal("loading");
        void refresh();
      }
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    document.addEventListener("visibilitychange", visible);
    return () => {
      revision.current++;
      onSessionLocked(null);
      channel.current = null;
      bus?.close();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh]);

  function beginMutation() {
    const ticket = ++revision.current;
    mutation.current = ticket;
    return ticket;
  }

  function endMutation(ticket: number) {
    if (mutation.current === ticket) mutation.current = null;
  }

  const value = useMemo<Ctx>(() => ({
    status, me,
    signedIn: (m) => { revision.current++; setMe(m); setStatus(m.locked ? "locked" : "ready"); },
    refresh,
    signOut: async () => {
      const ticket = beginMutation();
      setMe(null);
      setStatus("signedOut");
      channel.current?.postMessage("signedOut");
      try { await authApi.logout(); } catch { /* leave the local screen signed out */ }
      finally { endMutation(ticket); }
    },
    lock: async (keepalive = false) => {
      const ticket = beginMutation();
      try {
        await privacyApi.lock(keepalive);
        if (ticket === revision.current) {
          setStatus("locked");
          channel.current?.postMessage("locked");
        }
      } finally { endMutation(ticket); }
    },
    unlock: async (pin) => {
      const ticket = beginMutation();
      try {
        await privacyApi.unlock(pin);
        if (ticket === revision.current) setStatus("ready");
      } finally { endMutation(ticket); }
    },
  }), [status, me, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Ctx {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth must be used inside <AuthProvider>");
  return c;
}
