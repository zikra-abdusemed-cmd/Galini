import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@/types/chat";
import { planAutoTranslations } from "./autoTranslate";

const msg = (id: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id, conversation_id: "c1", from_me: false, body: id, created_at: "2026-01-01T10:00:00Z",
  expires_at: null, read: false, ...over,
});

describe("planAutoTranslations", () => {
  it("translates new incoming messages when enabled", () => {
    const seen = new Set<string>(), req = new Set<string>();
    const out = planAutoTranslations([msg("m1"), msg("m2")], seen, req, true, "en");
    expect(out.map((m) => m.id)).toEqual(["m1", "m2"]);
  });

  it("marks messages seen while disabled so enabling later skips history", () => {
    const seen = new Set<string>(), req = new Set<string>();
    const history = [msg("m1"), msg("m2")];
    expect(planAutoTranslations(history, seen, req, false, "en")).toEqual([]);
    // user enables auto-translation: the already-rendered messages must NOT be sent
    expect(planAutoTranslations(history, seen, req, true, "en")).toEqual([]);
    // only a genuinely new incoming message is translated
    const out = planAutoTranslations([...history, msg("m3")], seen, req, true, "en");
    expect(out.map((m) => m.id)).toEqual(["m3"]);
  });

  it("never translates outgoing or unsent messages", () => {
    const seen = new Set<string>(), req = new Set<string>();
    const out = planAutoTranslations(
      [msg("mine", { from_me: true }), msg("sending", { local: "sending" }), msg("ok")],
      seen, req, true, "am",
    );
    expect(out.map((m) => m.id)).toEqual(["ok"]);
  });

  it("dedups repeated events and rerenders for the same message+target", () => {
    const seen = new Set<string>(), req = new Set<string>();
    const items = [msg("m1")];
    planAutoTranslations(items, seen, req, true, "en");
    expect(planAutoTranslations(items, seen, req, true, "en")).toEqual([]);
    // a different target language is a different request
    expect(planAutoTranslations(items, seen, req, true, "am")).toEqual([]); // still seen -> nothing new
    const fresh = planAutoTranslations([msg("m2")], seen, req, true, "en");
    expect(fresh.map((m) => m.id)).toEqual(["m2"]);
  });
});
