"use client";

import { Button } from "@/components/ui/Button";
import { Card, Panel } from "@/components/ui/Card";
import { FeatureLayout } from "@/components/ui/FeatureLayout";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/Feedback";
import { Textarea } from "@/components/ui/Input";
import { api, ApiClientError } from "@/lib/api";
import Link from "next/link";
import { useEffect, useState } from "react";

type Scenario = { id: string; title: string };
type Section = { id: string; title: string; body: string };
type Message = {
  id?: string;
  role: string;
  content: string;
  intro?: string;
  sections?: Section[];
  sources?: { id: string; title: string }[];
};

export default function AssistantPage() {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [disclaimer, setDisclaimer] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ data: { scenarios: Scenario[]; disclaimer: string } }>("/api/v1/assistant/scenarios")
      .then((result) => {
        setScenarios(result.data.scenarios);
        setDisclaimer(result.data.disclaimer);
      })
      .catch((err) => setError(err instanceof ApiClientError ? err.body.message : "Unable to load guidance."))
      .finally(() => setLoading(false));
  }, []);

  async function ensureSession() {
    if (sessionId) return sessionId;
    const created = await api<{ data: { id: string } }>("/api/v1/assistant/sessions", {
      method: "POST",
      body: JSON.stringify({ title: "Guidance session" }),
    });
    setSessionId(created.data.id);
    return created.data.id;
  }

  async function send() {
    if (!text.trim() && !scenarioId) return;
    setPending(true);
    setError(null);
    try {
      const id = await ensureSession();
      const content = text.trim() || "Please share guidance for the selected scenario.";
      setMessages((current) => [...current, { role: "user", content }]);
      const response = await api<{
        data: Message;
      }>(`/api/v1/assistant/sessions/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content, scenario_id: scenarioId }),
      });
      setMessages((current) => [...current, response.data]);
      setText("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "The assistant could not respond.");
    } finally {
      setPending(false);
    }
  }

  if (loading) return <LoadingState label="Loading guidance" />;

  return (
    <FeatureLayout
      sidebar={
        <>
          <Card>
            <h2 className="font-display text-xl">Limits</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{disclaimer}</p>
          </Card>
          <Card>
            <h2 className="font-display text-xl">Related steps</h2>
            <div className="mt-3 flex flex-col gap-2 text-sm">
              <Link className="text-pink-600" href="/evidence">
                Open Evidence Vault
              </Link>
              <Link className="text-pink-600" href="/safety-plan">
                Open Safety Plan
              </Link>
              <Link className="text-pink-600" href="/support">
                Find support
              </Link>
            </div>
          </Card>
        </>
      }
    >
      <PageHeader
        eyebrow="Get Guidance"
        title="Describe what is happening, or choose a scenario."
        description="Answers are grounded in a small reviewed knowledge base. Galini will not ask you to upload intimate images here."
      />
      {error ? <ErrorState>{error}</ErrorState> : null}
      <div className="mb-6 flex flex-wrap gap-2">
        {scenarios.map((scenario) => (
          <button
            key={scenario.id}
            type="button"
            aria-pressed={scenarioId === scenario.id}
            onClick={() => setScenarioId(scenario.id === scenarioId ? null : scenario.id)}
            className={`min-h-11 cursor-pointer rounded-full border px-4 text-left text-sm ${
              scenarioId === scenario.id
                ? "border-pink-600 bg-pink-50 text-pink-600"
                : "border-border bg-surface text-text"
            }`}
          >
            {scenario.title}
          </button>
        ))}
      </div>
      {messages.length === 0 ? (
        <EmptyState title="No messages yet">
          Choose a scenario or write in your own words. You can stop at any time.
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {messages.map((message, index) => (
            <Card key={message.id ?? index} className={message.role === "user" ? "bg-pink-50" : ""}>
              <p className="text-xs text-muted">{message.role === "user" ? "You" : "Galini guidance"}</p>
              {message.role === "assistant" && message.sections?.length ? (
                <div className="mt-3 space-y-3">
                  {message.intro ? <p className="text-sm leading-7">{message.intro}</p> : null}
                  {message.sections.map((section, sectionIndex) => (
                    <Panel key={section.id}>
                      <p className="text-xs font-medium text-pink-600">
                        {sectionIndex + 1}. {section.title}
                      </p>
                      <p className="mt-2 text-sm leading-7">{section.body}</p>
                    </Panel>
                  ))}
                </div>
              ) : (
                <div className="mt-2 whitespace-pre-wrap text-sm leading-7">{message.content}</div>
              )}
              {message.sources?.length ? (
                <p className="mt-3 text-xs text-muted">
                  Sources: {message.sources.map((source) => source.title).join(" · ")}
                </p>
              ) : null}
            </Card>
          ))}
        </div>
      )}
      <div className="mt-6 space-y-3">
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Share only what you want to share."
          aria-label="Describe the situation"
        />
        <div className="flex justify-end">
          <Button onClick={send} disabled={pending}>
            {pending ? "Preparing guidance…" : "Get guidance"}
          </Button>
        </div>
      </div>
    </FeatureLayout>
  );
}
