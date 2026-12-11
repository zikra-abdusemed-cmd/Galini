import { describe, expect, it } from "vitest";
import { consultationPaths } from "./consultations";

describe("provisional consultation API paths", () => {
  it("uses the agreed versioned paths in one place", () => {
    expect(consultationPaths.mine).toBe("/api/v1/consultations/mine");
    expect(consultationPaths.cancel("id/1")).toBe("/api/v1/consultations/id%2F1/cancel");
    expect(consultationPaths.professionalList).toBe("/api/v1/professional/consultations");
    expect(consultationPaths.professionalProfile).toBe("/api/v1/professional/profile");
    expect(consultationPaths.notes("a/b")).toBe("/api/v1/professional/consultations/a%2Fb/notes");
  });
});
