"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConfirmAction, type ConfirmSpec } from "@/components/shared/ConfirmAction";
import { EmpowermentPathway } from "@/components/shared/EmpowermentPathway";
import { ContentLanguageNotice } from "@/components/shared/ContentLanguageNotice";
import { ResourceReveal } from "@/components/ui/ResourceReveal";
import { Button } from "@/components/ui/Button";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { planApi, safetyContentLanguage, type Plan, type PlanItem, type StepStatus } from "@/lib/api/plan";
import { errorKey, translate, useI18n, type Key } from "@/lib/i18n";

const STATUSES: StepStatus[] = ["complete", "incomplete", "not_applicable"];

export function SafetyPlanPage() {
  const { t, lang } = useI18n();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [err, setErr] = useState<Key | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);

  useEffect(() => { planApi.get().then(setPlan).catch((e) => setErr(errorKey(e))); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mark = async (item: PlanItem, status: StepStatus) => {
    if (item.status === status) return;
    setSaving(item.id); setErr(null);
    try { setPlan(await planApi.mark(item.id, status)); } catch (e) { setErr(errorKey(e)); } finally { setSaving(null); }
  };

  if (!plan) return <p className="p-6 text-muted">{t(err ?? "common.loading")}</p>;
  const contentLang = safetyContentLanguage(plan.groups, lang);
  const { applicable, complete } = plan.summary;
  const pct = applicable ? Math.round((complete / applicable) * 100) : 0;

  return (
    <div className="product-frame max-w-3xl space-y-5">
      <header>
        <h1 className="product-title font-display">{t("plan.title")}</h1>
        <p className="product-intro mt-1 text-muted">{t("plan.intro")}</p>
      </header>

      <ContentLanguageNotice actual={contentLang} reviewRequired={plan.translation_review?.[contentLang] === "review_required"} />
      <InlineNotice tone="warning">
        <h2 className="font-semibold">{t("plan.safetyTitle")}</h2>
        <p lang={contentLang} className="mt-1">{translate(contentLang, "plan.safetyBody")}</p>
      </InlineNotice>

      <div>
        <p className="text-sm font-medium" aria-live="polite">{t("plan.progress", { done: complete, total: applicable })}</p>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={applicable} aria-valuenow={complete} aria-label={t("plan.progress", { done: complete, total: applicable })}
          className="mt-2 h-2 overflow-hidden rounded-full bg-beige-100">
          <div className="h-full rounded-full bg-pink-600 transition-[width]" style={{ width: `${pct}%` }} />
        </div>
      </div>
      {err && <p role="alert" className="text-sm text-danger">{t(err)}</p>}

      {plan.groups.map((g) => (
        <section key={g.id} aria-labelledby={`g-${g.id}`}>
          <h2 lang={contentLang} id={`g-${g.id}`} className="mb-2 text-lg font-semibold">{g.title[contentLang]}</h2>
          <ul className="space-y-3">
            {g.items.map((it) => (
              <li key={it.id} className={`product-card ${it.status === "complete" ? "border-pink-200" : "border-line"} ${it.status === "not_applicable" ? "opacity-75" : ""}`}>
                <h3 lang={contentLang} className="font-medium leading-snug">{it.title[contentLang]}</h3>
                <details className="product-disclosure mt-2 text-sm">
                  <summary className="cursor-pointer font-medium text-pink-600">{t("plan.why")}</summary>
                  <p lang={contentLang} className="mt-1.5 leading-relaxed">{it.why[contentLang]}</p>
                </details>
                {it.caution && (
                  <p className="mt-2 rounded-lg bg-beige-100 px-3 py-2 text-sm leading-relaxed">
                    <strong>{t("plan.caution")}: </strong><span lang={contentLang}>{it.caution[contentLang]}</span>
                  </p>
                )}
                <div role="radiogroup" aria-label={t("plan.status")} className="mt-3 flex flex-wrap gap-2">
                  {STATUSES.map((s) => (
                    <button key={s} role="radio" aria-checked={it.status === s} disabled={saving === it.id} onClick={() => mark(it, s)}
                      className={`product-choice min-h-11 rounded-lg border px-3 py-1 text-sm ${it.status === s ? "border-pink-600 bg-pink-50 font-medium" : "border-line hover:bg-beige-50"}`}>
                      {it.status === s && s === "complete" && <span aria-hidden="true">✓ </span>}
                      {t(`plan.status.${s}` as Key)}
                    </button>
                  ))}
                  {it.link && <Link href={it.link} className="ml-auto inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-pink-600 hover:bg-pink-50">{t("plan.open")} →</Link>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <ResourceReveal className="pt-3"><EmpowermentPathway inPlan /></ResourceReveal>
      <p className="text-xs leading-relaxed text-muted">{t("plan.saved")}</p>
      <Button variant="secondary" onClick={() => setConfirm({
        title: t("plan.resetTitle"), body: t("plan.resetBody"), confirmLabel: t("plan.resetLabel"), danger: true,
        run: async () => setPlan(await planApi.reset()),
      })}>{t("plan.reset")}</Button>
      <ConfirmAction spec={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
