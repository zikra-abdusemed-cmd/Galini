import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@/types/chat";
import { markMineRead, mergeServerPage, upsert } from "./useChat";

const msg = (id: string, at: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id, conversation_id: "c1", from_me: true, body: id, created_at: at, expires_at: null, read: false, ...over,
});

describe("upsert", () => {
  it("replaces a message with the same id instead of duplicating (WS echo + HTTP response)", () => {
    const a = msg("m1", "2026-01-01T10:00:00Z");
    const out = upsert([a], { ...a, read: true });
    expect(out).toHaveLength(1);
    expect(out[0]!.read).toBe(true);
  });
  it("keeps chronological order for out-of-order arrivals", () => {
    const out = upsert([msg("m2", "2026-01-01T10:05:00Z")], msg("m1", "2026-01-01T10:00:00Z"));
    expect(out.map((m) => m.id)).toEqual(["m1", "m2"]);
  });
  it("does not mutate its input", () => {
    const list = [msg("m1", "2026-01-01T10:00:00Z")];
    upsert(list, msg("m2", "2026-01-01T10:01:00Z"));
    expect(list).toHaveLength(1);
  });
});

describe("markMineRead", () => {
  const list = [
    msg("m1", "2026-01-01T10:00:00Z"),
    msg("m2", "2026-01-01T10:01:00Z", { from_me: false }),
    msg("m3", "2026-01-01T10:02:00Z"),
  ];
  it("marks only MY messages up to and including the id", () => {
    const out = markMineRead(list, "m2");
    expect(out.map((m) => m.read)).toEqual([true, false, false]);
  });
  it("is a no-op for an unknown id", () => {
    expect(markMineRead(list, "nope")).toBe(list);
  });
});

describe("mergeServerPage", () => {
  it("keeps an optimistic message that a stale server page does not contain yet", () => {
    const sending = msg("c123", "2026-01-01T10:00:00Z", { local: "sending" });
    expect(mergeServerPage([], [sending]).map((m) => m.id)).toEqual(["c123"]);
  });
  it("keeps a WebSocket message newer than the page snapshot, drops nothing the server has", () => {
    const server = [msg("m1", "2026-01-01T10:00:00Z")];
    const live = msg("m2", "2026-01-01T10:01:00Z");
    expect(mergeServerPage(server, [server[0]!, live]).map((m) => m.id)).toEqual(["m1", "m2"]);
  });
  it("drops older on-screen messages the server no longer returns (e.g. expired or deleted)", () => {
    const server = [msg("m2", "2026-01-01T10:05:00Z")];
    expect(mergeServerPage(server, [msg("m1", "2026-01-01T10:00:00Z")]).map((m) => m.id)).toEqual(["m2"]);
  });
  it("prefers the server copy when ids match", () => {
    const out = mergeServerPage([msg("m1", "2026-01-01T10:00:00Z", { read: true })], [msg("m1", "2026-01-01T10:00:00Z")]);
    expect(out).toHaveLength(1);
    expect(out[0]!.read).toBe(true);
  });
});
