"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/Button";
import { FieldLabel, Select, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/Feedback";
import { GuidanceAnswer } from "@/features/guidance/GuidanceAnswer";
import { createGuidanceSession, type Guidance, type Scenario } from "@/features/guidance/session";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";
import { useI18n } from "@/lib/i18n";

type Catalog = { scenarios: Scenario[]; disclaimer: string };

export default function AssistantPage() {
  const { status, me } = useAuth();
  if (status !== "ready") return null;
  return <GuidanceConversation key={me?.id} />;
}

function GuidanceConversation() {
  const { lang, t } = useI18n();
  const { refresh } = useAuth();
  const [session] = useState(createGuidanceSession);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [scenarioId, setScenarioId] = useState("");
  const [text, setText] = useState("");
  const [turn, setTurn] = useState<{ question: string; answer: Guidance } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<"retry" | "uncertain" | "access" | null>(null);

  const reset = useCallback(() => {
    session.reset();
    setScenarioId("");
    setText("");
    setTurn(null);
    setSending(false);
    setError(null);
  }, [session]);

  useLayoutEffect(() => {
    // Clear the page before a browser history snapshot, even if the app is not unmounted.
    const onPageHide = () => flushSync(reset);
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        reset();
        void refresh();
      }
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      session.reset();
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [refresh, reset, session]);

  useEffect(() => {
    const controller = new AbortController();
    api<{ data: Catalog }>("/api/v1/assistant/scenarios", { signal: controller.signal, cache: "no-store" })
      .then((response) => {
        if (!controller.signal.aborted) setCatalog(response.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setCatalogFailed(true);
      });
    return () => controller.abort();
  }, [catalogAttempt]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const question = text.trim();
    const operation = session.send(question, scenarioId);
    if (!operation) return;
    setSending(true);
    setError(null);
    const result = await operation.result;
    if (operation.signal.aborted || result.kind === "cancelled") return;
    setSending(false);
    if (result.kind === "received") {
      setTurn({ question, answer: result.answer });
      setText("");
      setScenarioId("");
    } else if (result.kind === "access") {
      reset();
      setError("access");
      void refresh();
    } else {
      setError(result.kind);
    }
  }

  const previousTopic = catalog?.scenarios.find((scenario) => scenario.id === turn?.answer.scenario_id);

  return (
    <div className="w-full max-w-3xl">
      <PageHeader eyebrow={t("nav.guidance")} title={t("guidance.title")} description={t("guidance.description")} />
      <aside aria-label={t("nav.privacy")}>
      <p id="guidance-privacy" className="rounded-control border-l-2 border-brand bg-brand-soft px-4 py-3 text-sm leading-6 text-ink">{t("guidance.privacy")}</p>
      <p className="mt-2 text-sm text-muted">{t("guidance.contentLanguage")}</p>
      </aside>

      <div className="mt-4 space-y-1">
        <Button type="button" variant="secondary" onClick={reset} aria-describedby="guidance-fresh-note">
          {t("guidance.fresh")}
        </Button>
        <p id="guidance-fresh-note" className="text-xs leading-5 text-muted">{t("guidance.freshNote")}</p>
      </div>

      {turn ? (
        <div className="my-6 space-y-5">
          <section className="min-w-0 rounded-control border border-line bg-surface px-4 py-3">
            <h2 className="text-sm font-semibold">{t("guidance.question")}</h2>
            <p dir="auto" className="mt-1 whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere]">{turn.question}</p>
          </section>
          <GuidanceAnswer answer={turn.answer} disclaimer={catalog?.disclaimer ?? ""} t={t} />
        </div>
      ) : (
        <p className="mt-5 text-sm text-muted">{t("guidance.empty")}</p>
      )}

      <form onSubmit={submit} autoComplete="off" className="mt-6 grid min-w-0 gap-3 border-t border-line pt-5" aria-busy={sending}>
        {catalog ? (
          <div className="grid min-w-0 gap-1">
            <FieldLabel htmlFor="scenario">{t("guidance.scenario")}</FieldLabel>
            <Select id="scenario" value={scenarioId} disabled={sending} onChange={(event) => setScenarioId(event.target.value)}>
              <option value="">{t("guidance.freeText")}</option>
              {catalog.scenarios.map((scenario) => <option key={scenario.id} value={scenario.id} lang="en">{scenario.title}</option>)}
            </Select>
            {previousTopic && (
              <Button type="button" variant="quiet" className="justify-self-start" disabled={sending}
                aria-pressed={scenarioId === previousTopic.id}
                onClick={() => setScenarioId(scenarioId === previousTopic.id ? "" : previousTopic.id)}>
                {t("guidance.previousTopic")}
              </Button>
            )}
          </div>
        ) : (
          <div className="text-sm text-muted">
            <p role={catalogFailed ? "alert" : "status"}>{t(catalogFailed ? "guidance.loadError" : "guidance.loading")}</p>
            {catalogFailed && <Button type="button" variant="quiet" onClick={() => {
              setCatalogFailed(false);
              setCatalogAttempt((attempt) => attempt + 1);
            }}>{t("guidance.retryTopics")}</Button>}
          </div>
        )}
        <div className="grid min-w-0 gap-1">
          <FieldLabel htmlFor="guidance-question">{t(turn ? "guidance.followUp" : "guidance.input")}</FieldLabel>
          <Textarea id="guidance-question" value={text} onChange={(event) => setText(event.target.value)} maxLength={4000} rows={4}
            placeholder={t("guidance.placeholder")} dir="auto" readOnly={sending} spellCheck={false}
            aria-describedby={error ? "guidance-privacy guidance-error" : "guidance-privacy"} />
        </div>
        {error && (
          <p role="alert" id="guidance-error" className="text-sm text-danger">
            {t(error === "uncertain" ? "guidance.uncertain" : error === "access" ? "guidance.access" : "guidance.sendError")}
          </p>
        )}
        <Button type="submit" loading={sending} disabled={!text.trim()} className="justify-self-start">
          {t(error === "uncertain" ? "guidance.resend" : error === "retry" ? "guidance.retry" : "guidance.submit")}
        </Button>
      </form>
      <p role="status" aria-atomic="true" className="mt-2 text-sm text-muted">
        {sending ? t("guidance.sending") : turn && !error ? t("guidance.ready") : null}
      </p>
    </div>
  );
}
