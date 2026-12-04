"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { chatApi, type TranslationResult } from "@/lib/api/chat";

/** Opt-in AI translation. Nothing is sent to the provider until the user has accepted the disclosure. */
export function useTranslation(enabled: boolean) {
  const [available, setAvailable] = useState(false);
  const [consented, setConsented] = useState(false);
  const [asking, setAsking] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const consentedRef = useRef(false);
  consentedRef.current = consented;

  useEffect(() => {
    if (!enabled) return;
    chatApi.translationStatus().then((s) => { setAvailable(s.available); setConsented(s.consented); }).catch(() => setAvailable(false));
  }, [enabled]);

  /** Resolves true once translation is allowed (already consented, or the user just accepted). */
  const ensure = useCallback(() => {
    if (consentedRef.current) return Promise.resolve(true);
    setAsking(true);
    return new Promise<boolean>((res) => { resolver.current = res; });
  }, []);

  const accept = useCallback(async () => {
    await chatApi.translationConsent();
    setConsented(true); setAsking(false);
    resolver.current?.(true); resolver.current = null;
  }, []);

  const cancel = useCallback(() => { setAsking(false); resolver.current?.(false); resolver.current = null; }, []);
  const withdraw = useCallback(async () => { await chatApi.translationWithdraw(); setConsented(false); }, []);

  return {
    available, consented, asking, ensure, accept, cancel, withdraw,
    message: (convId: string, id: string, target: "en" | "am"): Promise<TranslationResult> => chatApi.translateMessage(convId, id, target),
    draft: (text: string, target: "en" | "am"): Promise<TranslationResult> => chatApi.translateDraft(text, target),
  };
}
export type TranslationApi = ReturnType<typeof useTranslation>;
