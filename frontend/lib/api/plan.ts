import { api } from "./client";

export type Bi = { en: string; am: string };
export type StepStatus = "complete" | "incomplete" | "not_applicable";
export interface PlanItem { id: string; title: Bi; why: Bi; caution: Bi | null; link: string | null; status: StepStatus }
export interface Plan {
  groups: { id: string; title: Bi; items: PlanItem[] }[];
  summary: { applicable: number; complete: number };
}

export const planApi = {
  get: () => api<Plan>("GET", "/safety-plan"),
  mark: (id: string, status: StepStatus) => api<Plan>("PATCH", `/safety-plan/items/${id}`, { status }),
  reset: () => api<Plan>("DELETE", "/safety-plan/progress"),
};
