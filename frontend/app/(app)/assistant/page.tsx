"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { PageHeader, ErrorState, LoadingState, PrivacyNotice } from "@/components/ui/Feedback";
import { api, ApiClientError } from "@/lib/api";

type Scenario = { id: string; title: string; description?: string };
type Section = { id: string; title: string; body: string };
type Guidance = { content: string; sections: Section[]; sources: { id: string; title: string }[]; disclaimer: string };

export default function AssistantPage() {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [disclaimer, setDisclaimer] = useState("");
  const [scenarioId, setScenarioId] = useState("");
  const [content, setContent] = useState("");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ data: { scenarios: Scenario[]; disclaimer: string } }>("/api/v1/assistant/scenarios")
      .then((response) => { setScenarios(response.data.scenarios); setDisclaimer(response.data.disclaimer); })
      .catch((err) => setError(err instanceof ApiClientError ? err.body.message : "Unable to load guidance."))
      .finally(() => setLoading(false));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError(null);
    try {
      const session = await api<{ data: { id: string } }>("/api/v1/assistant/sessions", { method: "POST", body: JSON.stringify({ title: "Guidance session" }) });
      const response = await api<{ data: Guidance }>(`/api/v1/assistant/sessions/${session.data.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: text.trim(), scenario_id: scenarioId || null }),
      });
      setContent(response.data.content);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "Unable to prepare guidance.");
    } finally {
      setSending(false);
    }
  }

  if (loading) return <LoadingState label="Loading safety guidance" />;

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6">
      <PageHeader eyebrow="Guidance" title="Understand what you can consider next" description="Galini uses a small reviewed knowledge set to provide general safety information. You remain in control." />
      <PrivacyNotice>Do not include names, passwords, intimate images, or details that are not needed for your question.</PrivacyNotice>
      {error && <div className="mt-4"><ErrorState>{error}</ErrorState></div>}
      <form onSubmit={submit} className="mt-6 grid gap-4">
        <label className="grid gap-1 text-sm font-medium" htmlFor="scenario">Choose a situation (optional)
          <select id="scenario" value={scenarioId} onChange={(event) => setScenarioId(event.target.value)} className="rounded-xl border border-line bg-surface p-3 font-normal">
            <option value="">Let me describe it</option>
            {scenarios.map((scenario) => <option key={scenario.id} value={scenario.id}>{scenario.title}</option>)}
          </select>
        </label>
        <Textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={4000} rows={5} placeholder="Describe what is happening in general terms…" aria-label="Describe your situation" />
        <Button type="submit" loading={sending}>Show options</Button>
      </form>
      {content && <Card className="mt-8"><h2 className="text-xl font-semibold">Guidance</h2><div className="mt-4 whitespace-pre-wrap text-sm leading-7">{content}</div><p className="mt-5 text-xs text-muted">{disclaimer}</p></Card>}
    </div>
  );
}
