// Fixed list on purpose: no free-form URLs, so the button can never be turned into an open redirect.
export const QUICK_EXIT_DESTINATIONS = {
  wikipedia: "https://www.wikipedia.org/",
  weather: "https://www.weather.com/",
  news: "https://www.bbc.com/news",
} as const;
export type QuickExitKey = keyof typeof QUICK_EXIT_DESTINATIONS;
const KEY = "galini.quickExit";

export function getQuickExit(): QuickExitKey {
  try { const v = localStorage.getItem(KEY); if (v && v in QUICK_EXIT_DESTINATIONS) return v as QuickExitKey; } catch { /* storage blocked */ }
  return "wikipedia";
}
export function setQuickExit(k: QuickExitKey) { try { localStorage.setItem(KEY, k); } catch { /* ignore */ } }
