import { describe, expect, it } from "vitest";
import { formatEATTimestamp } from "./time";

describe("Ethiopia timestamp formatting", () => {
  it("formats a UTC instant in East Africa Time", () => {
    expect(formatEATTimestamp("2024-01-01T00:00:00Z", "en")).toContain("03:00 EAT");
  });

  it("returns null for missing or invalid timestamps", () => {
    expect(formatEATTimestamp(null, "en")).toBeNull();
    expect(formatEATTimestamp("not-a-date", "en")).toBeNull();
  });
});
