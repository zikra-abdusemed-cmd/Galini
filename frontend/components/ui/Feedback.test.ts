import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/i18n";
import { ErrorState, LoadingState } from "./Feedback";
import { Modal } from "./Modal";

beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("shared UI accessibility", () => {
  it("announces errors and loading with different levels of urgency", () => {
    expect(renderToStaticMarkup(createElement(ErrorState, { children: "Try again" }))).toContain('role="alert"');
    expect(renderToStaticMarkup(createElement(LoadingState, { label: "Loading records" }))).toContain('role="status"');
  });

  it("gives each native dialog its own title relationship and non-submit dismiss button", () => {
    const html = renderToStaticMarkup(createElement(LanguageProvider, {
      children: ["Details", "Verification"].map((title) =>
        createElement(Modal, { key: title, title, open: true, onClose: vi.fn(), children: "Example" })),
    }));
    const ids = [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(html).toContain(`<h2 id="${id}"`);
    expect(html.match(/type="button"/g)).toHaveLength(2);
  });
});
