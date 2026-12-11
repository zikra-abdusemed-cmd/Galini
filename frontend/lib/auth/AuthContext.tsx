"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  const sessionRevision = useRef(0);

  const refresh = useCallback(async () => {
    const revision = ++sessionRevision.current;
    try {
      const m = await authApi.me();
      if (revision !== sessionRevision.current) return;
      setMe(m);
      setStatus(m.locked ? "locked" : "ready");
    } catch {
      if (revision !== sessionRevision.current) return;
      setMe(null);
      setStatus("signedOut");
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { onSessionLocked(() => setStatus((s) => (s === "ready" ? "locked" : s))); return () => onSessionLocked(null); }, []);

  const value = useMemo<Ctx>(() => ({
    status, me,
    signedIn: (m) => { sessionRevision.current++; setMe(m); setStatus("ready"); },
    refresh,
    signOut: async () => { try { await authApi.logout(); } catch { /* session may already be gone */ } sessionRevision.current++; setMe(null); setStatus("signedOut"); },
    lock: async (keepalive = false) => { await privacyApi.lock(keepalive); setStatus("locked"); },
    unlock: async (pin) => { await privacyApi.unlock(pin); setStatus("ready"); },
  }), [status, me, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Ctx {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth must be used inside <AuthProvider>");
  return c;
}
