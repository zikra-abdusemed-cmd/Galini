"use client";
import { useEffect } from "react";
import { getQuickExit, QUICK_EXIT_DESTINATIONS } from "@/features/privacy-mode/quickExit";
import { useAuth } from "@/lib/auth/AuthContext";
import { useI18n } from "@/lib/i18n";
import { usePrivacy } from "@/features/privacy-mode/PrivacyContext";

/** Module D quick exit. Honest limits: it leaves the page (and locks the session if a PIN exists).
 *  It cannot erase browser history, OS logs or network records, and says so. */
export function useQuickExit() {
  const { lock } = useAuth();
  const { settings } = usePrivacy();
  return () => {
    if (settings?.pin_set) void lock(true).catch(() => {}); // best effort; keepalive lets it finish while we navigate
    window.location.replace(QUICK_EXIT_DESTINATIONS[getQuickExit()]);
  };
}

export function QuickExit() {
  const { t } = useI18n();
  const exit = useQuickExit();

  // Escape three times quickly = quick exit (a keyboard route that needs no precise tapping)
  useEffect(() => {
    let presses: number[] = [];
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const now = Date.now();
      presses = [...presses.filter((p) => now - p < 1200), now];
      if (presses.length >= 3) { presses = []; exit(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <button
      type="button"
      title={t("shell.quickExitHint")}
      aria-label={`${t("shell.quickExit")}. ${t("shell.quickExitHint")}`}
      onClick={exit}
      className="product-paper min-h-11 rounded-lg border border-beige-300 px-3 py-1 text-sm font-semibold text-ink hover:bg-pink-50 active:bg-pink-100"
    >
      {t("shell.quickExit")}
    </button>
  );
}
