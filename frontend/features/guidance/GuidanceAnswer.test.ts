import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { translate, type Key } from "@/lib/i18n";
import { GuidanceAnswer } from "./GuidanceAnswer";
import type { Guidance } from "./session";

beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => { vi.unstubAllGlobals(); });

function render(answer: Guidance, lang: "en" | "am" = "en") {
  return renderToStaticMarkup(createElement(GuidanceAnswer, {
    answer, disclaimer: "General safety information.", t: (key: Key) => translate(lang, key),
  }));
}

describe("Guidance answer", () => {
  it("places safety before actions and information and escapes all returned text", () => {
    const html = render({
      content: "Plain fallback",
      sections: [
        { id: "harassment", title: "Relevant information", body: "Context" },
        { id: "evidence", title: "Preservation", body: "<img src=x>" },
        { id: "immediate_safety", title: "Consider safety", body: "If it is safe to do so." },
      ],
      sources: [{ id: "test", title: "Reviewed title" }],
    });
    expect(html.indexOf("Safety first")).toBeLessThan(html.indexOf("Actions to consider"));
    expect(html.indexOf("Actions to consider")).toBeLessThan(html.indexOf("Information about the situation"));
    expect(html).toContain("&lt;img src=x&gt;");
    expect(html).not.toContain("<img");
    expect(html).toContain("Reviewed title");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("Plain fallback");
  });

  it("renders a legacy plain-text answer without repeating its embedded disclaimer", () => {
    const html = render({ content: "Legacy answer\nGeneral safety information.", sections: [] });
    expect(html).toContain("Legacy answer");
    expect(html.match(/General safety information\./g)).toHaveLength(1);
    expect(html).not.toContain("Actions to consider");
  });

  it("presents the clarification intro and localized headings while keeping corpus language marked English", () => {
    const html = render({
      content: "Fallback",
      intro: "If you want, choose a situation or describe your main concern in general terms.",
      sections: [{ id: "immediate_safety", title: "Consider safety", body: "If it is safe." }],
    }, "am");
    expect(html).toContain(translate("am", "guidance.answer"));
    expect(html).toContain(translate("am", "guidance.safety"));
    expect(html).toMatch(/lang="en"[^>]*>If you want, choose a situation/);
    expect(html).not.toContain(translate("am", "guidance.actions"));
  });
});
