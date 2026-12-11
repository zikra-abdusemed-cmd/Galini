import { describe, expect, it } from "vitest";
import { am } from "./am";
import { en } from "./en";
import { om } from "./om";
import { ti } from "./ti";
import { isLang, LANGS, locale, preferredLanguage, translate } from "./index";
import { localizeField } from "./content";
import { safetyContentLanguage, type SafetyInstructions } from "@/lib/api/plan";

describe("dictionaries", () => {
  it.each([["am", am], ["om", om], ["ti", ti]])("%s has exactly the English keys", (_lang, dict) => {
    expect(Object.keys(dict).sort()).toEqual(Object.keys(en).sort());
  });
  it.each([["am", am], ["om", om], ["ti", ti]])("%s preserves placeholders and non-empty output", (_lang, dict) => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(dict[k].trim(), k).not.toBe("");
      expect(ph(dict[k]), `placeholders in ${k}`).toBe(ph(en[k]));
    }
  });
  const intentionalEnglish = new Set(["app.name", "priv.qe.wikipedia", "ev.cat.url", "ev.badge.telegram"]);
  it.each([["am", am], ["om", om], ["ti", ti]])("%s has no unintended English copies", (_lang, dict) => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      // Dashboard strings without reviewed translations visibly carry dash.draft.
      const pendingDashboardCopy = key.startsWith("dash.") || key.startsWith("consultation.status.");
      if (!intentionalEnglish.has(key) && !pendingDashboardCopy) expect(dict[key], key).not.toBe(en[key]);
    }
  });
  it.each([["am", am], ["om", om], ["ti", ti]])("%s translates dashboard statuses and labels drafts", (_lang, dict) => {
    for (const key of Object.keys(en).filter((item) => item.startsWith("consultation.status.")) as (keyof typeof en)[]) {
      expect(dict[key], key).not.toBe(en[key]);
    }
    expect(dict["dash.draft"]).not.toBe(en["dash.draft"]);
  });
  it.each([["am", am], ["ti", ti]])("%s uses Ethiopic script in ordinary interface strings", (_lang, dict) => {
    for (const key of Object.keys(dict) as (keyof typeof en)[]) {
      const pendingDashboardCopy = key.startsWith("dash.") || key.startsWith("consultation.status.");
      if (!intentionalEnglish.has(key) && !pendingDashboardCopy) expect(/\p{Script=Ethiopic}/u.test(dict[key]), key).toBe(true);
    }
  });
});

describe("locale selection", () => {
  it.each(LANGS)("accepts and restores $code or detects its browser locale", ({ code, locale: tag }) => {
    expect(isLang(code)).toBe(true);
    expect(preferredLanguage(code, "fr-FR")).toBe(code);
    expect(preferredLanguage(null, tag)).toBe(code);
    expect(locale(code)).toBe(tag);
  });
  it("falls back safely for invalid values", () => {
    expect(isLang("__proto__")).toBe(false);
    expect(preferredLanguage("invalid", "TI-et")).toBe("ti");
    expect(preferredLanguage("invalid", "fr-FR")).toBe("en");
  });
  it.each(["om", "ti"] as const)("localizes the safety advisory in %s", (lang) => {
    expect(translate(lang, "plan.safetyBody")).not.toBe(en["plan.safetyBody"]);
  });
});

describe("curated content", () => {
  it("reports the actual language of a localized or missing Guidance field", () => {
    const scenario = { title: "English scenario", title_om: "Haala", title_ti: "ኩነታት" };
    expect(localizeField(scenario, "title", "om")).toEqual({ text: "Haala", lang: "om" });
    expect(localizeField(scenario, "title", "ti")).toEqual({ text: "ኩነታት", lang: "ti" });
    expect(localizeField(scenario, "title", "am")).toEqual({ text: "English scenario", lang: "en" });
  });

  it("falls back to English for a checklist with an incomplete locale", () => {
    const title = { en: "Group", om: "Garee", ti: "ጉጅለ" };
    const groups: SafetyInstructions["groups"] = [{ id: "group", title, items: [{
      id: "step", title, why: title, caution: { en: "Caution", om: "Of eeggadhu" },
    }] }];
    expect(safetyContentLanguage(groups, "om")).toBe("om");
    expect(safetyContentLanguage(groups, "ti")).toBe("en");
  });
});

describe("translate()", () => {
  it("interpolates and switches language", () => {
    expect(translate("en", "shell.signedInAs", { alias: "Sara" })).toBe("Signed in as Sara");
    expect(translate("am", "shell.signedInAs", { alias: "Sara" })).toContain("Sara");
  });
  it("leaves unknown placeholders visible rather than printing undefined", () => {
    expect(translate("en", "shell.signedInAs", {})).toBe("Signed in as {alias}");
  });
});
