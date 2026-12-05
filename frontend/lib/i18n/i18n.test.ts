import { describe, expect, it } from "vitest";
import { am } from "./am";
import { en } from "./en";
import { translate } from "./index";

describe("dictionaries", () => {
  it("Amharic has exactly the English keys (nothing missing, nothing extra)", () => {
    expect(Object.keys(am).sort()).toEqual(Object.keys(en).sort());
  });
  it("every Amharic string is non-empty and uses the same {placeholders} as English", () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(am[k].trim(), k).not.toBe("");
      expect(ph(am[k]), `placeholders in ${k}`).toBe(ph(en[k]));
    }
  });
  it("Amharic strings actually contain Ethiopic script (catches accidental English copies)", () => {
    const allowedLatin = new Set(["tr.draftToEn", "tr.consent.2", "about.1"]); // contain brand/technical Latin by design
    for (const k of Object.keys(am) as (keyof typeof am)[]) {
      if (k === "app.name" || allowedLatin.has(k)) continue;
      expect(/[ሀ-፿]/.test(am[k]), k).toBe(true);
    }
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

describe("sensitive text disclosures", () => {
  it("explains guidance storage and discourages identifying details", () => {
    expect(translate("en", "guidance.privacy")).toMatch(/stores the messages you submit/);
    expect(translate("en", "guidance.privacy")).toMatch(/leave out names/);
    expect(translate("am", "guidance.privacy")).toContain("ያስቀምጣል");
  });

  it("distinguishes consultation storage from summary preference and delivery", () => {
    expect(translate("en", "consultation.privacy")).toMatch(/full message even when the incident summary box is unchecked/);
    expect(translate("en", "consultation.recorded")).toContain("No provider was contacted");
    expect(translate("am", "consultation.privacy")).toContain("ሙሉ መልእክትዎን");
    expect(translate("am", "consultation.recorded")).toContain("አልተነጋገረም");
  });
});
