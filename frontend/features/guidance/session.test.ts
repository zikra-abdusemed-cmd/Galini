import { describe, expect, it, vi } from "vitest";
import { ApiClientError, type api } from "@/lib/api";
import { createGuidanceSession } from "./session";

const answer = { data: { content: "Synthetic guidance", scenario_id: "account-compromised" } };
const created = { data: { id: "first-session" } };

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((fulfill) => { resolve = fulfill; });
  return { promise, resolve };
}

describe("Guidance interaction", () => {
  it("reuses the session and sends only the current question and a deliberately selected topic", async () => {
    const request = vi.fn<typeof api>().mockResolvedValueOnce(created).mockResolvedValue(answer);
    const session = createGuidanceSession(request as typeof api);
    expect(await session.send(" First question ", "")?.result).toEqual({ kind: "received", answer: answer.data });
    await session.send("Unrelated follow-up", "")?.result;
    await session.send("Chosen follow-up", "account-compromised")?.result;
    expect(request.mock.calls.map(([path, init]) => [path, JSON.parse(String(init?.body))])).toEqual([
      ["/api/v1/assistant/sessions", {}],
      ["/api/v1/assistant/sessions/first-session/messages", { content: "First question", scenario_id: null }],
      ["/api/v1/assistant/sessions/first-session/messages", { content: "Unrelated follow-up", scenario_id: null }],
      ["/api/v1/assistant/sessions/first-session/messages", { content: "Chosen follow-up", scenario_id: "account-compromised" }],
    ]);
  });

  it("keeps one operation pending, ignores blank and duplicate submits, and resumes after completion", async () => {
    const response = deferred<typeof answer>();
    const request = vi.fn<typeof api>().mockResolvedValueOnce(created).mockReturnValueOnce(response.promise);
    const session = createGuidanceSession(request as typeof api);
    expect(session.send("   ", "")).toBeUndefined();
    const operation = session.send("Question", "")!;
    expect(session.send("Question", "")).toBeUndefined();
    expect(request).toHaveBeenCalledTimes(1);
    response.resolve(answer);
    await operation.result;
    expect(request).toHaveBeenCalledTimes(2);
    request.mockResolvedValueOnce(answer);
    expect((await session.send("New question", "")?.result)?.kind).toBe("received");
  });

  it("does not retry a message when the response is lost", async () => {
    const request = vi.fn<typeof api>().mockResolvedValueOnce(created).mockRejectedValueOnce(new TypeError("Network error"));
    const session = createGuidanceSession(request as typeof api);
    expect(await session.send("Question", "")?.result).toEqual({ kind: "uncertain" });
    expect(request).toHaveBeenCalledTimes(2);
    request.mockResolvedValueOnce(answer);
    expect((await session.send("Question", "")?.result)?.kind).toBe("received");
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("allows a deliberate retry if session creation failed before the message was sent", async () => {
    const request = vi.fn<typeof api>().mockRejectedValueOnce(new TypeError("Network error"));
    const session = createGuidanceSession(request as typeof api);
    expect(await session.send("Question", "")?.result).toEqual({ kind: "retry" });
    expect(request).toHaveBeenCalledTimes(1);
    request.mockResolvedValueOnce(created).mockResolvedValueOnce(answer);
    expect((await session.send("Question", "")?.result)?.kind).toBe("received");
    expect(request.mock.calls[1]?.[0]).toBe("/api/v1/assistant/sessions");
  });

  it("offers a safe retry for the backend's pre-storage corpus failure", async () => {
    const request = vi.fn<typeof api>().mockResolvedValueOnce(created)
      .mockRejectedValueOnce(new ApiClientError(503, { code: "GUIDANCE_UNAVAILABLE", message: "Unavailable" }));
    const session = createGuidanceSession(request as typeof api);
    expect(await session.send("Question", "")?.result).toEqual({ kind: "retry" });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("drops the old session on fresh start and never sends a message from aborted session creation", async () => {
    const delayedSession = deferred<typeof created>();
    const request = vi.fn<typeof api>().mockReturnValueOnce(delayedSession.promise)
      .mockResolvedValueOnce({ data: { id: "fresh-session" } }).mockResolvedValueOnce(answer);
    const session = createGuidanceSession(request as typeof api);
    const stale = session.send("Old question", "")!;
    session.reset();
    expect(stale.signal.aborted).toBe(true);
    expect((await session.send("Fresh question", "")?.result)?.kind).toBe("received");
    delayedSession.resolve(created);
    expect(await stale.result).toEqual({ kind: "cancelled" });
    expect(request.mock.calls.map(([path]) => path)).toEqual([
      "/api/v1/assistant/sessions", "/api/v1/assistant/sessions", "/api/v1/assistant/sessions/fresh-session/messages",
    ]);
  });

  it("discards a stale message response even if the request ignores cancellation", async () => {
    const delayed = deferred<typeof answer>();
    const request = vi.fn<typeof api>().mockResolvedValueOnce(created).mockReturnValueOnce(delayed.promise);
    const session = createGuidanceSession(request as typeof api);
    const stale = session.send("Private question", "")!;
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(2);
    session.reset();
    delayed.resolve(answer);
    expect(await stale.result).toEqual({ kind: "cancelled" });
  });

  it.each([401, 423])("clears the reusable session when the server returns %s", async (status) => {
    const request = vi.fn<typeof api>().mockResolvedValueOnce(created)
      .mockRejectedValueOnce(new ApiClientError(status, { code: "UNAVAILABLE", message: "Unavailable" }));
    const session = createGuidanceSession(request as typeof api);
    expect(await session.send("Private question", "")?.result).toEqual({ kind: "access" });
    request.mockResolvedValueOnce({ data: { id: "new-session" } }).mockResolvedValueOnce(answer);
    expect((await session.send("New question", "")?.result)?.kind).toBe("received");
    expect(request.mock.calls[2]?.[0]).toBe("/api/v1/assistant/sessions");
  });
});
