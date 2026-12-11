import { api } from "./client";
import type { Lang } from "@/lib/i18n/preference";
import type { LocalizedText, ReviewByLocale } from "@/lib/i18n/content";

export type StepStatus = "complete" | "incomplete" | "not_applicable";
interface SafetyItem { id: string; title: LocalizedText; why: LocalizedText; caution: LocalizedText | null }
interface SafetyGroup<Item extends SafetyItem> { id: string; title: LocalizedText; items: Item[] }
export interface SafetyInstructions {
  groups: SafetyGroup<SafetyItem>[];
  translation_review?: ReviewByLocale;
}
export interface PlanItem extends SafetyItem { link: string | null; status: StepStatus }
export interface Plan extends SafetyInstructions {
  groups: SafetyGroup<PlanItem>[];
  summary: { applicable: number; complete: number };
}

export function safetyContentLanguage(groups: SafetyInstructions["groups"], requested: Lang): Lang {
  const translated = (field: LocalizedText) => Boolean(field[requested]?.trim());
  const complete = groups.length > 0 && groups.every((group) => translated(group.title) && group.items.every((item) =>
    translated(item.title) && translated(item.why) && (!item.caution || translated(item.caution))));
  return complete ? requested : "en";
}

export const planApi = {
  get: () => api<Plan>("GET", "/safety-plan"),
  mark: (id: string, status: StepStatus) => api<Plan>("PATCH", `/safety-plan/items/${id}`, { status }),
  reset: () => api<Plan>("DELETE", "/safety-plan/progress"),
};
