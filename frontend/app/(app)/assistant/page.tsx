"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { PageHeader, ErrorState, LoadingState, PrivacyNotice } from "@/components/ui/Feedback";
import { api } from "@/lib/api";
import { errorText, useI18n } from "@/lib/i18n";

type Scenario = { id: string; title: string; title_am?: string };
type Section = { id: string; title: string; body: string };
type Guidance = { content: string; sections: Section[]; sources: { id: string; title: string }[]; disclaimer: string };
type Knowledge = { scenarios: Scenario[]; disclaimer: string; disclaimer_am?: string };

export default function AssistantPage() {
  const { t, lang } = useI18n();
  const [knowledge, setKnowledge] = useState<Knowledge | null>(null);
  const [scenarioId, setScenarioId] = useState("");
  const [guidance, setGuidance] = useState<{ content: string; disclaimer: string } | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ data: Knowledge }>("/api/v1/assistant/scenarios")
      .then((response) => setKnowledge(response.data))
      .catch((err) => setError(errorText(err, t)))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError(null);
    try {
      const session = await api<{ data: { id: string } }>("/api/v1/assistant/sessions", {
        method: "POST", body: JSON.stringify({ title: t("guide.result") }),
      });
      const response = await api<{ data: Guidance }>(`/api/v1/assistant/sessions/${session.data.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: text.trim(), scenario_id: scenarioId || null, lang }),
      });
      setGuidance({ content: response.data.content, disclaimer: response.data.disclaimer });
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setSending(false);
    }
  }

  if (loading) return <LoadingState label={t("guide.loading")} />;

  const scenarioTitle = (scenario: Scenario) => (lang === "am" && scenario.title_am) || scenario.title;
  const fallbackDisclaimer = (lang === "am" && knowledge?.disclaimer_am) || knowledge?.disclaimer || "";

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6">
      <PageHeader eyebrow={t("nav.guidance")} title={t("guide.title")} description={t("guide.description")} />
      <PrivacyNotice>{t("guide.privacy")}</PrivacyNotice>
      {error && <div className="mt-4"><ErrorState>{error}</ErrorState></div>}
      <form onSubmit={submit} className="mt-6 grid gap-4">
        <label className="grid gap-1 text-sm font-medium" htmlFor="scenario">{t("guide.scenario")}
          <select id="scenario" value={scenarioId} onChange={(event) => setScenarioId(event.target.value)} className="rounded-xl border border-line bg-surface p-3 font-normal">
            <option value="">{t("guide.describeOwn")}</option>
            {(knowledge?.scenarios ?? []).map((scenario) => <option key={scenario.id} value={scenario.id}>{scenarioTitle(scenario)}</option>)}
          </select>
        </label>
        <Textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={4000} rows={5} placeholder={t("guide.placeholder")} aria-label={t("guide.inputLabel")} />
        <Button type="submit" loading={sending}>{t("guide.submit")}</Button>
      </form>
      {guidance && (
        <Card className="mt-8">
          <h2 className="text-xl font-semibold">{t("guide.result")}</h2>
          <div className="mt-4 whitespace-pre-wrap text-sm leading-7">{guidance.content}</div>
          <p className="mt-5 text-xs text-muted">{guidance.disclaimer || fallbackDisclaimer}</p>
        </Card>
      )}
    </div>
  );
}
