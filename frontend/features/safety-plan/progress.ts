import type { Plan } from "@/lib/api/plan";

/** A PATCH returns the full plan but only confirms the step that was requested. */
export function applySavedStep(current: Plan, saved: Plan, stepId: string): Plan {
  const status = saved.groups.flatMap((group) => group.items).find((item) => item.id === stepId)?.status;
  if (!status) return current;
  const groups = current.groups.map((group) => ({
    ...group,
    items: group.items.map((item) => item.id === stepId ? { ...item, status } : item),
  }));
  const steps = groups.flatMap((group) => group.items);
  return {
    groups,
    summary: {
      complete: steps.filter((item) => item.status === "complete").length,
      applicable: steps.filter((item) => item.status !== "not_applicable").length,
    },
  };
}

/** Synchronous guards cover events that arrive before React renders the disabled controls. */
export function createPlanSaveGuard() {
  const steps = new Set<string>();
  let resetting = false;
  return {
    beginStep(id: string) {
      if (resetting || steps.has(id)) return false;
      steps.add(id);
      return true;
    },
    endStep(id: string) { steps.delete(id); },
    beginReset() {
      if (resetting || steps.size) return false;
      resetting = true;
      return true;
    },
    endReset() { resetting = false; },
  };
}
