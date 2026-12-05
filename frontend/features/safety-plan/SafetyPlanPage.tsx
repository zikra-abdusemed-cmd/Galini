"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConfirmAction, type ConfirmSpec } from "@/components/shared/ConfirmAction";
import { Button } from "@/components/ui/Button";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { LoadingState, PageHeader } from "@/components/ui/Feedback";
import { planApi, type Plan, type PlanItem, type StepStatus } from "@/lib/api/plan";
import { errorText, useI18n, type Key } from "@/lib/i18n";
import { applySavedStep, createPlanSaveGuard } from "./progress";

const STATUSES: StepStatus[] = ["complete", "incomplete", "not_applicable"];

export function SafetyPlanPage() {
  const { t, lang } = useI18n();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState<string[]>([]);
  const [resetting, setResetting] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [guard] = useState(createPlanSaveGuard);
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);

  useEffect(() => {
    let current = true;
    planApi.get().then((value) => { if (current) setPlan(value); })
      .catch((e) => { if (current) setErr(errorText(e, t)); });
    return () => { current = false; };
  }, [attempt]); // Use the active language when the request starts.

  const mark = async (item: PlanItem, status: StepStatus) => {
    if (item.status === status || !guard.beginStep(item.id)) return;
    setSaving((current) => [...current, item.id]); setErr(null); setResetDone(false);
    try {
      const saved = await planApi.mark(item.id, status);
      setPlan((current) => current && applySavedStep(current, saved, item.id));
    } catch (e) { setErr(errorText(e, t)); } finally {
      guard.endStep(item.id);
      setSaving((current) => current.filter((id) => id !== item.id));
    }
  };

  if (!plan) return err ? <div className="space-y-3">
    <p role="alert" className="text-danger">{err}</p>
    <Button variant="secondary" onClick={() => { setErr(null); setAttempt((value) => value + 1); }}>{t("guidance.retry")}</Button>
  </div> : <LoadingState label={t("plan.title")} />;
  const { applicable, complete } = plan.summary;
  const pct = applicable ? Math.round((complete / applicable) * 100) : 0;

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader title={t("plan.title")} description={t("plan.intro")} />

      <InlineNotice tone="warning">
        <h2 className="font-semibold">{t("plan.safetyTitle")}</h2>
        <p className="mt-1">{t("plan.safetyBody")}</p>
      </InlineNotice>

      <div className="rounded-card border border-line bg-surface p-4">
        <p className="text-sm font-medium" aria-live="polite">{t("plan.progress", { done: complete, total: applicable })}</p>
        {applicable > 0 && <div role="progressbar" aria-valuemin={0} aria-valuemax={applicable} aria-valuenow={complete} aria-label={t("plan.progress", { done: complete, total: applicable })}
          className="mt-2 h-2 overflow-hidden rounded-full bg-brand-soft">
          <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
        </div>}
        {saving.length > 0 && <p role="status" className="mt-2 text-sm text-muted">{t("common.wait")}</p>}
      </div>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}

      {plan.groups.map((g) => (
        <section key={g.id} aria-labelledby={`g-${g.id}`}>
          <h2 id={`g-${g.id}`} className="border-b border-line pb-3 text-lg font-semibold">{g.title[lang]}</h2>
          <ul className="divide-y divide-line">
            {g.items.map((it) => (
              <li key={it.id} className="py-4">
                <h3 id={`step-${it.id}`} className="font-medium leading-snug">{it.title[lang]}</h3>
                <details className="mt-2 text-sm">
                  <summary className="min-h-control cursor-pointer py-3 font-medium text-brand">{t("plan.why")}</summary>
                  <p className="mt-1.5 leading-relaxed">{it.why[lang]}</p>
                </details>
                {it.caution && (
                  <p className="mt-2 rounded-control bg-warning-soft px-3 py-2 text-sm leading-relaxed text-warning">
                    <strong>{t("plan.caution")}: </strong>{it.caution[lang]}
                  </p>
                )}
                <fieldset aria-labelledby={`step-${it.id}`} disabled={resetting || saving.includes(it.id)} className="mt-3 flex flex-wrap gap-2">
                  <legend className="sr-only">{t("plan.status")}</legend>
                  {STATUSES.map((s) => (
                    <label key={s} className="flex min-h-control items-center gap-2 rounded-control border border-control px-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:disabled]:text-muted">
                      <input type="radio" name={`status-${it.id}`} checked={it.status === s} className="h-4 w-4 accent-brand"
                        onChange={() => void mark(it, s)} />
                      {t(`plan.status.${s}` as Key)}
                    </label>
                  ))}
                </fieldset>
                {it.link && <Link href={it.link} className="mt-2 inline-flex min-h-control items-center rounded-control px-3 text-sm font-medium text-brand hover:bg-brand-soft">{t("plan.open")} →</Link>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="text-xs leading-relaxed text-muted">{t("plan.saved")}</p>
      <Button variant="secondary" disabled={saving.length > 0 || resetting} onClick={() => setConfirm({
        title: t("plan.resetTitle"), body: t("plan.resetBody"), confirmLabel: t("plan.resetLabel"), danger: true,
        run: async () => {
          if (!guard.beginReset()) return;
          setResetting(true); setErr(null); setResetDone(false);
          try { setPlan(await planApi.reset()); setResetDone(true); }
          finally { guard.endReset(); setResetting(false); }
        },
      })}>{t("plan.reset")}</Button>
      <ConfirmAction spec={confirm} onClose={() => setConfirm(null)} />
      {resetDone && <p role="status" className="text-sm text-success">{t("plan.resetDone")}</p>}
    </div>
  );
}
