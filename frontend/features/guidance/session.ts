import { api, ApiClientError } from "@/lib/api";

export type Scenario = { id: string; title: string };
export type Guidance = {
  content: string;
  sections?: { id: string; title: string; body: string }[];
  sources?: { id: string; title: string }[];
  intro?: string | null;
  scenario_id?: string | null;
  disclaimer?: string;
};

type SendResult =
  | { kind: "received"; answer: Guidance }
  | { kind: "access" | "retry" | "uncertain" | "cancelled" };

const BASE = "/api/v1/assistant";

export function createGuidanceSession(request: typeof api = api) {
  let sessionId: string | undefined;
  let latest: AbortController | undefined;
  let pending = false;

  async function exchange(question: string, scenarioId: string, signal: AbortSignal): Promise<SendResult> {
    let sendingMessage = false;
    try {
      if (!sessionId) {
        const created = await request<{ data: { id: string } }>(`${BASE}/sessions`, {
          method: "POST",
          body: JSON.stringify({}),
          cache: "no-store",
          signal,
        });
        signal.throwIfAborted();
        if (!created?.data?.id) return { kind: "retry" };
        sessionId = created.data.id;
      }
      sendingMessage = true;
      const response = await request<{ data: Guidance }>(`${BASE}/sessions/${sessionId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: question, scenario_id: scenarioId || null }),
        cache: "no-store",
        signal,
      });
      signal.throwIfAborted();
      if (typeof response?.data?.content !== "string") return { kind: "uncertain" };
      return { kind: "received", answer: response.data };
    } catch (error) {
      if (signal.aborted) return { kind: "cancelled" };
      if (error instanceof ApiClientError) {
        if (error.status === 401 || error.status === 423) {
          sessionId = undefined;
          return { kind: "access" };
        }
        if (error.status === 404) sessionId = undefined;
        // These checks run before a message is stored, including the local corpus failure.
        if (error.status === 403 || error.status === 404 || error.status === 422
            || (error.status === 503 && error.body.code === "GUIDANCE_UNAVAILABLE")) {
          return { kind: "retry" };
        }
      }
      return { kind: sendingMessage ? "uncertain" : "retry" };
    }
  }

  return {
    send(question: string, scenarioId: string) {
      const text = question.trim();
      if (!text || pending) return;
      pending = true;
      const operation = new AbortController();
      latest = operation;
      const result = exchange(text, scenarioId, operation.signal).finally(() => {
        if (latest === operation) pending = false;
      });
      return { result, signal: operation.signal };
    },
    reset() {
      latest?.abort();
      latest = undefined;
      pending = false;
      sessionId = undefined;
    },
  };
}
