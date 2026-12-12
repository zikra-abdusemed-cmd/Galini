import { locale, type Lang } from "@/lib/i18n";

/** Format an ISO timestamp that represents a UTC instant in Ethiopia local time. */
export function formatEATTimestamp(value: string | null | undefined, lang: Lang): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return `${new Intl.DateTimeFormat(locale(lang), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Addis_Ababa",
  }).format(date)} EAT`;
}
