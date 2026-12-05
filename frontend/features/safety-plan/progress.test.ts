import { describe, expect, it } from "vitest";
import type { Plan, StepStatus } from "@/lib/api/plan";
import { applySavedStep, createPlanSaveGuard } from "./progress";

function plan(first: StepStatus, second: StepStatus): Plan {
  const title = { en: "Example", am: "ምሳሌ" };
  const items = [first, second].map((status, index) => ({
    id: String(index), title, why: title, status, caution: null, link: null,
  }));
  return {
    groups: [{ id: "group", title, items }],
    summary: {
      applicable: items.filter((item) => item.status !== "not_applicable").length,
      complete: items.filter((item) => item.status === "complete").length,
    },
  };
}

describe("Safety Plan save ordering", () => {
  it("applies only the requested step from an out-of-order full snapshot", () => {
    const initial = plan("incomplete", "incomplete");
    const newer = applySavedStep(initial, plan("incomplete", "not_applicable"), "1");
    const stale = applySavedStep(newer, plan("complete", "incomplete"), "0");
    expect(stale).toEqual(plan("complete", "not_applicable"));
    expect(initial).toEqual(plan("incomplete", "incomplete"));
  });

  it("prevents duplicate same-item saves and a reset crossing pending writes", () => {
    const guard = createPlanSaveGuard();
    expect(guard.beginStep("0")).toBe(true);
    expect(guard.beginStep("0")).toBe(false);
    expect(guard.beginStep("1")).toBe(true);
    expect(guard.beginReset()).toBe(false);
    guard.endStep("0");
    expect(guard.beginReset()).toBe(false);
    guard.endStep("1");
    expect(guard.beginReset()).toBe(true);
    expect(guard.beginStep("0")).toBe(false);
    expect(guard.beginReset()).toBe(false);
    guard.endReset();
    expect(guard.beginStep("0")).toBe(true);
  });
});
