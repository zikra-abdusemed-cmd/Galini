"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { privacyApi, type PrivacySettings } from "@/lib/api/privacy";
import { useAuth } from "@/lib/auth/AuthContext";

interface Ctx { settings: PrivacySettings | null; settingsFailed: boolean; setSettings: (s: PrivacySettings) => void; reload: () => Promise<void> }
const PrivacyContext = createContext<Ctx | null>(null);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [settings, setSettings] = useState<PrivacySettings | null>(null);
  const [settingsFailed, setSettingsFailed] = useState(false);
  const reload = useCallback(async () => {
    setSettingsFailed(false);
    try { setSettings(await privacyApi.settings()); } catch { setSettingsFailed(true); }
  }, []);
  useEffect(() => { if (status === "ready") void reload(); else setSettings(null); }, [status, reload]);
  const value = useMemo(() => ({ settings, settingsFailed, setSettings, reload }), [settings, settingsFailed, reload]);
  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
}

export const usePrivacy = (): Ctx => {
  const c = useContext(PrivacyContext);
  if (!c) throw new Error("usePrivacy must be used inside <PrivacyProvider>");
  return c;
};
