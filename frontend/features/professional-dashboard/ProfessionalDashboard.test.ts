import { describe, expect, it } from "vitest";
import { permitted } from "./ProfessionalDashboard";

describe("professional dashboard role gate", () => {
  it.each([["lawyer", "lawyer"], ["psychologist", "psychologist"], ["counselor", "counselor"]] as const)("allows the matching %s role", (role, routeRole) => {
    expect(permitted(role, routeRole)).toBe(true);
  });
  it("keeps survivors, guests, admins, and legacy therapists out of professional dashboards", () => {
    for (const role of ["user", "survivor", "guest", "admin", "therapist"] as const) {
      expect(permitted(role, "counselor")).toBe(false);
    }
  });
});
