"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorKey, type Key } from "@/lib/i18n";
import { chatApi, type TranslationResult } from "@/lib/api/chat";

export type TargetLanguage = "en" | "am" | "om" | "ti";

/** Opt-in AI translation. Nothing is sent to the provider until the user has accepted the disclosure. */
export function useTranslation(enabled: boolean) {
  const [availability, setAvailability] = useState<"loading" | "ready" | "unconfigured" | "error">("loading");
  const [statusRequest, setStatusRequest] = useState(0);
  const retryStatus = useCallback(() => setStatusRequest((n) => n + 1), []);
  const [consented, setConsented] = useState(false);
  const [asking, setAsking] = useState(false);
  // Automatic incoming-message translation state (opt-in, off by default).
  // target_language is null until the user explicitly picks one; callers fall back to the UI language.
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [autoTargetLanguage, setAutoTargetLanguage] = useState<TargetLanguage | null>(null);
  const [autoLoading, setAutoLoading] = useState(false);
  const [autoError, setAutoError] = useState<Key | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  // One shared pending consent prompt: concurrent ensure() calls (e.g. several
  // auto-translated messages arriving together) await the same answer.
  const pendingRef = useRef<Promise<boolean> | null>(null);
  const consentedRef = useRef(false);
  consentedRef.current = consented;

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    setAvailability("loading");
    chatApi.translationStatus().then((s) => {
      if (!current) return;
      setAvailability(s.available ? "ready" : "unconfigured");
      setConsented(s.consented);
    }).catch(() => { if (current) setAvailability("error"); });
    window.addEventListener("online", retryStatus);
    return () => { current = false; window.removeEventListener("online", retryStatus); };
  }, [enabled, statusRequest, retryStatus]);

  useEffect(() => {
    if (!enabled) return;
    chatApi.translationAutomaticStatus().then((s) => {
      setAutoEnabled(!!s.enabled);
      setAutoTargetLanguage((s.target_language as TargetLanguage | null) ?? null);
    }).catch(() => { /* settings endpoint may not exist yet on older servers */ });
  }, [enabled]);

  /** Resolves true once translation is allowed (already consented, or the user just accepted). */
  const ensure = useCallback(() => {
    if (consentedRef.current) return Promise.resolve(true);
    if (pendingRef.current) return pendingRef.current;
    setAsking(true);
    pendingRef.current = new Promise<boolean>((res) => { resolver.current = res; });
    return pendingRef.current;
  }, []);

  const settle = useCallback((ok: boolean) => {
    setAsking(false);
    pendingRef.current = null;
    resolver.current?.(ok); resolver.current = null;
  }, []);

  const accept = useCallback(async () => {
    await chatApi.translationConsent();
    setConsented(true);
    settle(true);
  }, [settle]);

  const cancel = useCallback(() => settle(false), [settle]);
  const withdraw = useCallback(async () => { await chatApi.translationWithdraw(); setConsented(false); }, []);

  const setAutomaticTranslation = useCallback(async (enabled: boolean, targetLanguage: TargetLanguage) => {
    setAutoLoading(true);
    setAutoError(null);
    try {
      const s = await chatApi.translationAutomaticSet({ enabled, target_language: targetLanguage });
      setAutoEnabled(!!s.enabled);
      setAutoTargetLanguage((s.target_language as TargetLanguage | null) ?? targetLanguage);
    } catch (e) {
      setAutoError(errorKey(e));
    } finally {
      setAutoLoading(false);
    }
  }, []);

  return {
    available: availability === "ready", availability, retryStatus, consented, asking, ensure, accept, cancel, withdraw,
    autoEnabled, autoTargetLanguage, autoLoading, autoError, setAutomaticTranslation,
    message: (convId: string, id: string, target: TargetLanguage): Promise<TranslationResult> => chatApi.translateMessage(convId, id, target),
    draft: (text: string, target: TargetLanguage): Promise<TranslationResult> => chatApi.translateDraft(text, target),
  };
}
export type TranslationApi = ReturnType<typeof useTranslation>;
