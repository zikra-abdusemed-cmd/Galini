import { locale, type Key, type Lang } from "@/lib/i18n";

export const TIMER_OPTIONS: { value: number | null; key: Key }[] = [
  { value: null, key: "timer.off" },
  { value: 3600, key: "timer.1h" },
  { value: 86400, key: "timer.24h" },
  { value: 604800, key: "timer.7d" },
];
export const timerKey = (s: number | null): Key => TIMER_OPTIONS.find((o) => o.value === s)?.key ?? "timer.off";

export const initial = (alias: string) => ([...alias.trim()][0] ?? "?").toUpperCase();

export const clock = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleTimeString(locale(lang), { hour: "2-digit", minute: "2-digit" });

export function dayLabel(iso: string, lang: Lang, t: (k: Key) => string) {
  const d = new Date(iso), today = new Date(), yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return t("date.today");
  if (d.toDateString() === yest.toDateString()) return t("date.yesterday");
  return d.toLocaleDateString(locale(lang), { day: "numeric", month: "short", year: "numeric" });
}

export const listTime = (iso: string, lang: Lang) =>
  new Date(iso).toDateString() === new Date().toDateString()
    ? clock(iso, lang)
    : new Date(iso).toLocaleDateString(locale(lang), { day: "numeric", month: "short" });
