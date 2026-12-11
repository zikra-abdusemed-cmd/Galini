"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSurvivorConsultations, type ConsultationStatus, type SurvivorConsultation } from "@/lib/api/consultations";
import { ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";
import { useI18n, type Key } from "@/lib/i18n";
import { StatusBadge } from "@/components/ui/Feedback";
import { ConfirmAction, type ConfirmSpec } from "@/components/shared/ConfirmAction";
import { cancelSurvivorConsultation } from "@/lib/api/consultations";

const statuses: ConsultationStatus[] = ["submitted", "assigned", "accepted", "scheduled", "in_progress", "completed"];
const keys: Record<ConsultationStatus, Key> = { submitted: "consultation.status.submitted", assigned: "consultation.status.assigned", accepted: "consultation.status.accepted", declined: "consultation.status.declined", scheduled: "consultation.status.scheduled", in_progress: "consultation.status.inProgress", completed: "consultation.status.completed", cancelled: "consultation.status.cancelled", reassignment_required: "consultation.status.reassignment" };
const helpKeys: Record<ConsultationStatus, Key> = { submitted: "dash.statusHelp.submitted", assigned: "dash.statusHelp.assigned", accepted: "dash.statusHelp.accepted", declined: "dash.statusHelp.declined", scheduled: "dash.statusHelp.scheduled", in_progress: "dash.statusHelp.inProgress", completed: "dash.statusHelp.completed", cancelled: "dash.statusHelp.cancelled", reassignment_required: "dash.statusHelp.reassignment_required" };
const tones: Record<ConsultationStatus, "neutral" | "success" | "warning" | "danger"> = { submitted: "neutral", assigned: "warning", accepted: "success", declined: "danger", scheduled: "success", in_progress: "warning", completed: "success", cancelled: "neutral", reassignment_required: "warning" };
function formatted(value: string, lang: string) { const d = new Date(value); return Number.isNaN(d.getTime()) ? null : new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(d); }
function statusKey(status: string): Key { return Object.hasOwn(keys, status) ? keys[status as ConsultationStatus] : "dash.statusUnknown"; }
function helpKey(status: string): Key | null { return Object.hasOwn(helpKeys, status) ? helpKeys[status as ConsultationStatus] : null; }
function statusTone(status: string): "neutral" | "success" | "warning" | "danger" { return tones[status as ConsultationStatus] ?? "neutral"; }

export function SurvivorConsultationOverview() {
  const { me } = useAuth();
  const { t, lang } = useI18n();
  const [items, setItems] = useState<SurvivorConsultation[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "pending" | "error" | "unauthorized">("loading");
  const [retry, setRetry] = useState(0);
  const [cancelTarget, setCancelTarget] = useState<SurvivorConsultation | null>(null);
  useEffect(() => {
    if (!me || (me.role !== "user" && me.role !== "survivor")) return;
    let alive = true;
    setState("loading");
    getSurvivorConsultations().then((data) => { if (alive) { setItems(data); setState("ready"); } })
      .catch((error: unknown) => { if (alive) setState(error instanceof ApiClientError && error.status === 404 ? "pending" : error instanceof ApiClientError && [401, 403].includes(error.status) ? "unauthorized" : "error"); });
    return () => { alive = false; };
  }, [me, retry]);
  if (!me || (me.role !== "user" && me.role !== "survivor")) return null;
  const cancelSpec: ConfirmSpec | null = cancelTarget?.allowed_actions?.includes("cancel") ? {
    title: t("dash.cancelTitle"), body: t("dash.cancelBody"), confirmLabel: t("dash.cancelAction"), danger: true,
    run: async () => { await cancelSurvivorConsultation(cancelTarget.id); setCancelTarget(null); setRetry((n) => n + 1); },
  } : null;
  return <section aria-labelledby="survivor-consultations" className="mt-8">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 id="survivor-consultations" className="font-display text-2xl font-semibold">{t("dash.myConsultations")}</h2><p className="mt-1 text-sm text-muted">{t("dash.survivorIntro")}</p></div><Link className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-medium text-pink-700 hover:bg-pink-50" href="/support">{t("dash.supportLink")}</Link></div>
    {lang !== "en" && <p lang={lang} className="mb-4 rounded-xl bg-beige-50 p-3 text-sm text-muted">{t("dash.draft")}</p>}
    {state === "loading" ? <p role="status" className="rounded-xl border border-line p-4 text-sm text-muted">{t("common.loading")}</p>
      : state === "pending" ? <div className="rounded-2xl border border-dashed border-line p-5 text-sm text-muted">{t("dash.pendingIntegration")}</div>
      : state === "unauthorized" ? <div role="alert" className="rounded-2xl border border-pink-200 bg-pink-50 p-5 text-sm">{t("dash.unauthorized")}</div>
      : state === "error" ? <div role="alert" className="rounded-2xl border border-pink-200 bg-pink-50 p-5 text-sm"><p>{t("dash.loadError")}</p><button className="mt-2 min-h-11 px-3 underline" onClick={() => setRetry((n) => n + 1)}>{t("dash.retry")}</button></div>
      : items.length === 0 ? <div className="rounded-2xl border border-dashed border-line p-5 text-sm text-muted">{t("dash.noOwnConsultations")}</div>
      : <ul className="grid gap-3 md:grid-cols-2">{items.map((item) => {
        const step = statuses.indexOf(item.status);
        const help = helpKey(item.status);
        return <li key={item.id} className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{item.reference || t("dash.consultation")}</h3><StatusBadge tone={statusTone(item.status)}>{t(statusKey(item.status))}</StatusBadge></div>
          {help && <p lang="en" className="mt-2 text-sm leading-5 text-muted">{t(help)}</p>}
          <p className="mt-2 text-sm text-muted">{item.category || t("dash.categoryPending")}</p>
          {item.submitted_at && <p className="mt-1 text-xs text-muted">{t("dash.submitted")}: {formatted(item.submitted_at, lang) ?? t("dash.dateUnavailable")}</p>}
          {item.professional?.alias && <p className="mt-2 text-sm">{t("dash.professional")}: {item.professional.alias}{item.professional.role ? ` · ${t(`role.${item.professional.role}` as Key)}` : ""}</p>}
          {item.appointment?.starts_at && <p className="mt-2 text-sm">{t("dash.appointment")}: {formatted(item.appointment.starts_at, lang) ?? t("dash.dateUnavailable")}{item.appointment.timezone ? ` · ${item.appointment.timezone}` : ""}</p>}
          {item.consent_status && <p className="mt-2 text-xs text-muted">{t("dash.consent")}: {t(Object.hasOwn({ granted: true, denied: true, withdrawn: true, pending: true }, item.consent_status) ? `dash.consent.${item.consent_status}` as Key : "dash.statusUnknown")}</p>}
          {item.allowed_actions?.includes("cancel") && <button type="button" onClick={() => setCancelTarget(item)} className="mt-4 min-h-11 rounded-xl border border-pink-300 px-4 text-sm font-medium text-pink-800 hover:bg-pink-50">{t("dash.cancelAction")}</button>}
          {step >= 0 && <ol aria-label={t("dash.progress")} className="mt-4 grid grid-cols-3 gap-1 text-center text-[11px] sm:grid-cols-6">{statuses.map((status, index) => <li key={status} aria-current={status === item.status ? "step" : undefined} className={`rounded-lg px-1 py-2 ${status === item.status ? "bg-pink-100 font-semibold text-pink-900" : index < step ? "bg-beige-100 text-text" : "bg-stone-50 text-muted"}`}>{t(keys[status])}</li>)}</ol>}
          <p className="mt-3 text-xs leading-5 text-muted">{t("dash.nextSteps")}</p>
        </li>;
      })}</ul>}
    <ConfirmAction spec={cancelSpec} onClose={() => setCancelTarget(null)} />
  </section>;
}
