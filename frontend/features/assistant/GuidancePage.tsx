"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ContentLanguageNotice } from "@/components/shared/ContentLanguageNotice";
import { ErrorState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Feedback";
import { PageContainer } from "@/components/ui/FeatureLayout";
import { Textarea } from "@/components/ui/Input";
import { api, ApiClientError } from "@/lib/api";
import { bilingualLocale, errorKey, useI18n, type Key, type Lang } from "@/lib/i18n";
import { localizeField, type GuidanceCatalog, type GuidanceScenario, type TranslationReview } from "@/lib/i18n/content";

type Section = { id: string; title: string; body: string; relevant?: boolean; same_as?: string | null };
type Guidance = {
  lang?: Lang;
  requested_lang?: Lang;
  translation_review?: TranslationReview | null;
  content: string;
  intro?: string;
  disclaimer: string;
  sections: Section[];
  sources: { id: string; title: string }[];
  scenario_title?: string | null;
  follow_up?: boolean;
  notices?: { kind: "urgent" | "self_harm" | "deadline"; text: string }[];
  highlights?: { text: string; source_id: string; source_title: string }[];
  highlights_title?: string;
  next_steps?: { id: string; href: string; label: string }[];
};
type Turn = { id: number; question: string; answer: Guidance };

export function GuidancePage({ guest = false }: { guest?: boolean }) {
  const { t, lang } = useI18n();
  const [knowledge, setKnowledge] = useState<GuidanceCatalog | null>(null);
  const [scenarioId, setScenarioId] = useState("");
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const base = guest ? "/api/v1/public/assistant" : "/api/v1/assistant";
  const latestRef = useRef<HTMLHeadingElement>(null);
  const guestRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    api<{ data: GuidanceCatalog }>(`${base}/scenarios`, guest ? { credentials: "omit" } : undefined)
      .then((response) => {
        setKnowledge(response.data);
        // Home links here with ?scenario=<id>; read it without a Suspense boundary.
        const wanted = new URLSearchParams(window.location.search).get("scenario");
        if (wanted && response.data.scenarios.some((s) => s.id === wanted)) setScenarioId(wanted);
      })
      .catch((err) => setError(errorKey(err)))
      .finally(() => setLoading(false));
  }, [base, guest]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!turns.length || !latestRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    latestRef.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    latestRef.current.focus({ preventScroll: true });
  }, [turns.length]);

  const scenarioTitle = (scenario: GuidanceScenario) => localizeField(scenario, "title", lang);
  const selected = knowledge?.scenarios.find((s) => s.id === scenarioId);
  const fallbackDisclaimer = knowledge ? localizeField(knowledge, "disclaimer", lang) : undefined;

  async function newSession() {
    const session = await api<{ data: { id: string } }>("/api/v1/assistant/sessions", {
      method: "POST", body: JSON.stringify({ title: t("guide.result") }),
    });
    setSessionId(session.data.id);
    return session.data.id;
  }

  async function ask(id: string, content: string) {
    return api<{ data: Guidance }>(`/api/v1/assistant/sessions/${id}/messages`, {
      method: "POST",
      body: JSON.stringify({ content, scenario_id: scenarioId || null, lang }),
    });
  }

  async function submit(event?: React.FormEvent) {
    event?.preventDefault();
    // A chosen situation is enough on its own; the reviewed guidance for it does not need the person's story.
    const content = text.trim() || (selected ? scenarioTitle(selected).text : "");
    if (!content || sending) return;
    setSending(true);
    setError(null);
    try {
      if (guest) {
        const request = new AbortController();
        guestRequest.current = request;
        const response = await api<{ data: Guidance }>(`${base}/answer`, {
          method: "POST",
          credentials: "omit",
          signal: request.signal,
          body: JSON.stringify({ content, scenario_id: scenarioId || null, lang }),
        });
        setTurns([{ id: Date.now(), question: "", answer: { requested_lang: lang, ...response.data, lang: response.data.lang ?? bilingualLocale(lang) } }]);
      } else {
        let id = sessionId ?? (await newSession());
        let response;
        try {
          response = await ask(id, content);
        } catch (err) {
          if (!(err instanceof ApiClientError && err.status === 404) || !sessionId) throw err;
          id = await newSession(); // the earlier conversation no longer exists; start a fresh one once
          response = await ask(id, content);
        }
        const answer = { requested_lang: lang, ...response.data, lang: response.data.lang ?? bilingualLocale(lang) };
        setTurns((current) => [...current, { id: Date.now(), question: content, answer }]);
      }
      setText("");
      setScenarioId(""); // follow-ups are matched from the conversation itself
    } catch (err) {
      setError(errorKey(err)); // the typed text is kept so nothing has to be retyped
    } finally {
      setSending(false);
    }
  }

  function reset() {
    setTurns([]);
    setSessionId(null);
    setScenarioId("");
    setText("");
    setError(null);
  }

  useEffect(() => {
    if (!guest) return;
    const cancelRequest = () => guestRequest.current?.abort();
    // A page restored from the browser's back-forward cache starts with a blank form.
    function clearRestoredPage(event: PageTransitionEvent) {
      if (event.persisted) {
        setTurns([]);
        setText("");
        setScenarioId("");
        setError(null);
      }
    }
    window.addEventListener("pagehide", cancelRequest);
    window.addEventListener("pageshow", clearRestoredPage);
    return () => {
      cancelRequest();
      window.removeEventListener("pagehide", cancelRequest);
      window.removeEventListener("pageshow", clearRestoredPage);
    };
  }, [guest]);

  if (loading) return <PageContainer width="narrow"><LoadingState label={t("guide.loading")} /></PageContainer>;

  const started = !guest && turns.length > 0;

  return (
    <PageContainer width="narrow">
      <PageHeader eyebrow={t("nav.guidance")} title={t("guide.title")} description={t("guide.description")} />

      {guest && <p className="mb-6 text-sm leading-6 text-muted">{t("public.guidancePrivacy")}</p>}

      {!started && knowledge && knowledge.scenarios.length > 0 && (
        <section aria-labelledby="guide-common" className="mb-8">
          {!turns.length && (
            <ContentLanguageNotice actual={knowledge.scenarios.some((scenario) => scenarioTitle(scenario).lang !== lang) ? "en" : lang}
              reviewRequired={knowledge.translation_review?.[lang] === "review_required"} />
          )}
          <h2 id="guide-common" className="text-xs font-medium uppercase tracking-wide text-muted">{t("guide.common")}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {knowledge.scenarios.map((scenario) => {
              const active = scenario.id === scenarioId;
              const title = scenarioTitle(scenario);
              return (
                <li key={scenario.id}>
                  <button type="button" aria-pressed={active} onClick={() => setScenarioId(active ? "" : scenario.id)}
                    className={`min-h-10 rounded-full border px-4 text-left text-sm transition-colors ${active ? "border-pink-600 bg-pink-600 text-white" : "border-line bg-surface text-ink hover:border-pink-400"}`}>
                    <span lang={title.lang}>{title.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {turns.map((turn, index) => (
        <div key={turn.id} className="mb-10">
          {!guest && <div className="mb-5 flex justify-end">
            <p className="max-w-[85%] whitespace-pre-wrap rounded-bubble rounded-br-md bg-beige-100 px-4 py-3 text-sm leading-6">
              <span className="sr-only">{t("guide.you")}: </span>{turn.question}
            </p>
          </div>}
          <Answer guest={guest} guidance={turn.answer} fallbackDisclaimer={fallbackDisclaimer} seen={shownBefore(turns.slice(0, index))}
            headingRef={index === turns.length - 1 ? latestRef : undefined} />
        </div>
      ))}

      {error && <div className="mb-4"><ErrorState>{t(error)}</ErrorState></div>}

      <form onSubmit={submit} autoComplete={guest ? "off" : undefined} className={started ? "sticky bottom-0 -mx-4 border-t border-line bg-background px-4 pb-4 pt-3 sm:-mx-6 sm:px-6" : "grid gap-3"}>
        <label htmlFor="guide-text" className={started ? "sr-only" : "text-sm font-medium"}>
          {t(started ? "guide.followUp" : "guide.orDescribe")}
        </label>
        {selected && !started && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            {t("guide.selected", { title: scenarioTitle(selected).text })}
            <button type="button" onClick={() => setScenarioId("")} className="min-h-9 rounded-lg px-2 text-pink-700 hover:bg-pink-50">{t("guide.clearSituation")}</button>
            <span className="w-full text-xs">{t("guide.chosenOnly")}</span>
          </p>
        )}
        <div className={started ? "flex items-end gap-2" : "grid gap-3"}>
          <Textarea id="guide-text" value={text} maxLength={4000} rows={started ? 2 : 5}
            className={started ? "!min-h-[3.25rem] resize-none" : undefined}
            placeholder={t(started ? "guide.followUp" : "guide.placeholder")}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) void submit(); }} />
          <div className={started ? "shrink-0" : "flex flex-wrap items-center justify-between gap-3"}>
            {!guest && !started && <span className="text-xs text-muted">{t("guide.privacy")}</span>}
            <Button type="submit" loading={sending} disabled={!text.trim() && !selected}>
              {t(started ? "guide.send" : "guide.submit")}
            </Button>
          </div>
        </div>
        {started && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className="hidden sm:inline">{t("guide.shortcut")}</span>
            <button type="button" onClick={reset} className="min-h-9 rounded-lg px-2 text-pink-700 hover:bg-pink-50">{t("guide.newConversation")}</button>
          </div>
        )}
        <p aria-live="polite" className="sr-only">{sending ? t("guide.thinking") : ""}</p>
      </form>
      {sending && <p className="mt-3 text-sm text-muted" aria-hidden="true">{t("guide.thinking")}</p>}
    </PageContainer>
  );
}

type Seen = { texts: Set<string>; any: boolean };

/** Everything earlier answers already showed, so a follow-up only expands what is new. */
function shownBefore(earlier: Turn[]): Seen {
  const texts = new Set<string>();
  for (const turn of earlier) {
    turn.answer.sections?.forEach((section) => texts.add(section.body));
    turn.answer.highlights?.forEach((item) => texts.add(item.text));
    if (turn.answer.intro) texts.add(turn.answer.intro);
    texts.add(turn.answer.disclaimer);
  }
  return { texts, any: earlier.length > 0 };
}

const guestNextSteps: Record<string, string> = {
  "/safety-plan": "/safety",
  "/support": "/support-directory",
};

function Answer({ guest, guidance, fallbackDisclaimer, headingRef, seen }: {
  guest: boolean;
  guidance: Guidance;
  fallbackDisclaimer?: { text: string; lang: Lang };
  headingRef?: React.Ref<HTMLHeadingElement>;
  seen: Seen;
}) {
  const { t } = useI18n();
  const notice = <ContentLanguageNotice actual={guidance.lang ?? "en"} requested={guidance.requested_lang}
    reviewRequired={guidance.translation_review === "review_required"} />;
  // Older API versions return only "content"; show it as text rather than nothing.
  if (!guidance.sections?.length) {
    return (
      <article>
        <h2 ref={headingRef} tabIndex={-1} className="font-display text-xl font-semibold outline-none">{t("guide.result")}</h2>
        {notice}
        <div lang={guidance.lang} className="mt-3 whitespace-pre-wrap text-sm leading-7">{guidance.content}</div>
      </article>
    );
  }
  const position = (id: string) => guidance.sections.findIndex((s) => s.id === id) + 1;
  const highlights = (guidance.highlights ?? []).filter((item) => !seen.texts.has(item.text));
  const nextSteps = (guidance.next_steps ?? []).filter((step) => !guest || Object.hasOwn(guestNextSteps, step.href));
  const newSections = guidance.sections.filter((section) => !section.same_as && !seen.texts.has(section.body));
  const nothingNew = seen.any && highlights.length === 0 && newSections.length === 0 && !guidance.notices?.length;

  return (
    <article className="text-sm leading-7">
      <h2 ref={headingRef} tabIndex={-1} className="sr-only outline-none">{t("guide.result")}</h2>

      {guidance.notices?.map((notice) => (
        <div key={notice.kind} lang={guidance.lang} role={notice.kind === "deadline" ? "note" : "alert"}
          className={`mb-4 rounded-xl border-l-4 px-4 py-3 ${notice.kind === "deadline" ? "border-warning bg-[#f8f1e7]" : "border-danger bg-[#f8ecee]"}`}>
          {notice.text}
        </div>
      ))}
      {notice}

      {guidance.scenario_title && (
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-pink-700">{t(guidance.follow_up ? "guide.continuing" : "guide.situation", { title: guidance.scenario_title })}</p>
      )}
      {guidance.intro && !seen.texts.has(guidance.intro) && <p lang={guidance.lang} className="text-ink">{guidance.intro}</p>}
      {nothingNew && <p className="text-ink">{t("guide.nothingNew")}</p>}

      {highlights.length > 0 && (
        <section lang={guidance.lang} className="mt-5">
          <h3 className="font-display text-lg font-semibold">{guidance.highlights_title}</h3>
          <ul className="mt-2 grid gap-3">
            {highlights.map((item) => (
              <li key={item.text} className="border-l-2 border-pink-400 pl-4">
                <p>{item.text}</p>
                <p className="text-xs text-muted">{item.source_title}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!nothingNew && <ol className="mt-6 divide-y divide-line border-y border-line">
        {guidance.sections.map((section, index) => (
          <li key={section.id}>
            {section.same_as || seen.texts.has(section.body) ? (
              <div className="flex flex-wrap items-baseline gap-x-3 py-3">
                <span className="w-6 text-muted tabular-nums">{index + 1}.</span>
                <span lang={guidance.lang} className="font-medium">{section.title}</span>
                <span className="text-muted">
                  {section.same_as ? t("guide.seeAbove", { n: String(position(section.same_as)) }) : t("guide.shownEarlier")}
                </span>
              </div>
            ) : (
              <details open={section.relevant !== false} className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 py-2 marker:content-none">
                  <span className="w-6 text-muted tabular-nums">{index + 1}.</span>
                  <span lang={guidance.lang} className="flex-1 font-medium">{section.title}</span>
                  {section.relevant && <StatusBadge>{t("guide.relevant")}</StatusBadge>}
                  <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-90">›</span>
                </summary>
                <p lang={guidance.lang} className="whitespace-pre-line pb-4 pl-9 text-ink">{section.body}</p>
              </details>
            )}
          </li>
        ))}
      </ol>}

      {nextSteps.length > 0 && (
        <nav aria-label={t("guide.nextTitle")} className="mt-6">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted">{t("guide.nextTitle")}</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {nextSteps.map((step) => (
              <li key={step.id}>
                <Link lang={guidance.lang} href={guest ? guestNextSteps[step.href]! : step.href}
                  className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 font-medium text-ink transition-colors hover:border-pink-400 hover:bg-pink-50">
                  {step.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {guidance.sources.length > 0 && (
        <p className="mt-6 text-xs text-muted">{t("guide.sources")}: <span lang={guidance.lang}>{guidance.sources.map((s) => s.title).join(" · ")}</span></p>
      )}
      {!seen.texts.has(guidance.disclaimer) && (
        <p lang={guidance.disclaimer ? guidance.lang : fallbackDisclaimer?.lang} className="mt-2 text-xs leading-5 text-muted">{guidance.disclaimer || fallbackDisclaimer?.text}</p>
      )}
    </article>
  );
}
