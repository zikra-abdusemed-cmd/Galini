import { describe, expect, it } from "vitest";
import { landingCopy } from "./copy";
import { education, statMessages } from "./messages";
import { learning, statistics, topics } from "./research";

describe("landing content", () => {
  it("keeps the nine supplied values and four priorities explicit", () => {
    expect(Object.fromEntries(statistics.map(({ id, value }) => [id, value]))).toEqual({
      physical: 24, spousal: 34, disclosure: 66, stigma: 50, sexual: 10,
      partner: 19.8, help: 22.5, marriage: 40.3, fgm: 65,
    });
    expect(statistics.filter(({ highlighted }) => highlighted).map(({ id }) => id)).toEqual(["physical", "spousal", "disclosure", "stigma"]);
    for (const entry of statistics) {
      expect(entry.verification).toBe("source-checked");
      expect(entry.geography).toBe("Ethiopia");
      expect(new URL(entry.url).protocol).toBe("https:");
      expect(entry.age).not.toBe("");
      expect(entry.period).not.toBe("");
    }
  });

  it("has all educational topics and preserves the numerical claims in each locale", () => {
    for (const lang of ["en", "am", "om", "ti"] as const) {
      expect(Object.keys(education[lang]).sort()).toEqual([...topics].sort());
      expect(Object.values(landingCopy[lang]).every((text) => text.trim())).toBe(true);
      for (const item of statistics) {
        const [title, body] = statMessages[lang][item.id];
        expect(title.trim()).not.toBe("");
        expect(body).toContain(`${item.value}%`);
        if (item.id !== "stigma") expect(body).toContain(item.age);
      }
    }
  });

  it("uses direct HTTPS links for dated course checks", () => {
    for (const item of learning) {
      const url = new URL(item.url);
      expect(url.protocol).toBe("https:");
      expect(url.search).toBe("");
      expect(item.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
