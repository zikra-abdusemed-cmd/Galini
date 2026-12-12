import { describe, expect, it } from "vitest";
import { navigationFor } from "./AppShell";
import { professionalHref } from "@/components/shared/ProfessionalEntryLink";
import { roleHome } from "@/lib/auth/roles";

const me = (role: string, verified = false, is_demo = false) => ({ role, verified, is_demo }) as never;

describe("role-based navigation", () => {
  it("survivor gets core tools plus messages and the application link", () => {
    const hrefs = navigationFor(me("survivor")).map((n) => n.href);
    expect(hrefs).toContain("/home");
    expect(hrefs).toContain("/support/chat");
    expect(hrefs).toContain("/resources");
    expect(hrefs).toContain("/professional-application");
    expect(hrefs).not.toContain("/admin");
  });

  it("verified lawyer gets dashboard anchors and messages, not survivor tools", () => {
    const hrefs = navigationFor(me("lawyer", true)).map((n) => n.href);
    expect(hrefs).toEqual([
      "/lawyer/dashboard",
      "/lawyer/dashboard#assigned-title",
      "/support/chat",
      "/resources",
      "/lawyer/dashboard#profile-title",
    ]);
  });

  it("admin gets the admin workspace and shared resources link", () => {
    expect(navigationFor(me("admin")).map((n) => n.href)).toEqual(["/admin", "/resources"]);
  });

  it("verified therapist gets chat-only navigation, never survivor tools or dashboards", () => {
    const hrefs = navigationFor(me("therapist", true)).map((n) => n.href);
    expect(hrefs).toEqual(["/support/chat", "/resources", "/privacy"]);
    expect(hrefs).not.toContain("/home");
    expect(hrefs.some((h) => h.includes("dashboard"))).toBe(false);
  });

  it("demo users never see the professional application link", () => {
    const hrefs = navigationFor(me("survivor", false, true)).map((n) => n.href);
    expect(hrefs).not.toContain("/professional-application");
  });
});

describe("role home destinations", () => {
  it("maps every role to its workspace", () => {
    expect(roleHome("survivor")).toBe("/home");
    expect(roleHome("admin")).toBe("/admin");
    expect(roleHome("lawyer")).toBe("/lawyer/dashboard");
    expect(roleHome("psychologist")).toBe("/psychologist/dashboard");
    expect(roleHome("counselor")).toBe("/counsellor/dashboard");
    expect(roleHome("therapist")).toBe("/support/chat");
  });
});

describe("professional entry destinations", () => {
  it("routes guests through login with a safe return", () => {
    expect(professionalHref(null, "signedOut")).toBe("/login?next=%2Fprofessional-application");
  });
  it("routes survivors to the application and verified professionals to their workspace", () => {
    expect(professionalHref(me("survivor"), "ready")).toBe("/professional-application");
    expect(professionalHref(me("lawyer", true), "ready")).toBe("/lawyer/dashboard");
    expect(professionalHref(me("therapist", true), "ready")).toBe("/support/chat");
    expect(professionalHref(me("admin"), "ready")).toBe("/admin/professional-applications");
  });
});
