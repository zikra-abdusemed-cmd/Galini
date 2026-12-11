"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { DashboardHeader } from "@/components/ui/DashboardHeader";
import { useI18n, type Key } from "@/lib/i18n";
import { applications, applicationError, states, type Application, type ApplicationDetail, type ApplicationStatus } from "@/features/professional-applications/api";

const pageSize = 25;

export default function ApplicationReviewPage() {
  const { me } = useAuth();
  const { t, lang } = useI18n();
  const authorized = me?.role === "admin" && !me.is_demo;
  const [filter, setFilter] = useState<ApplicationStatus>("pending");
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState<Application[]>([]);
  const [more, setMore] = useState(false);
  const [detail, setDetail] = useState<ApplicationDetail | null>(null);
  const [verified, setVerified] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Key>();
  const [result, setResult] = useState<ApplicationStatus>();
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!authorized) return;
    let active = true;
    setLoading(true);
    setRows([]);
    setMore(false);
    applications.list(filter, offset).then(({ items, has_more }) => {
      if (active) { setRows(items); setMore(has_more); }
    }).catch((cause) => {
      if (active) setError(applicationError(cause));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authorized, filter, offset, revision]);

  function closeDetail() {
    setDetail(null);
    setVerified(false);
    setReason("");
  }

  async function open(id: string) {
    closeDetail();
    setError(undefined);
    setResult(undefined);
    setBusy(true);
    try {
      setDetail(await applications.detail(id));
    } catch (cause) {
      setError(applicationError(cause));
    } finally {
      setBusy(false);
    }
  }

  async function decide(approve: boolean) {
    if (!detail || (approve ? !verified : !reason.trim())) return;
    setBusy(true);
    setError(undefined);
    try {
      const decision = await applications.decide(detail.id, approve, reason.trim());
      setResult(decision.status);
      closeDetail();
      setRevision((value) => value + 1);
    } catch (cause) {
      const key = applicationError(cause);
      setError(key);
      if (key === "professional.resolved" || key === "professional.ineligible" ||
          key === "professional.denied" || key === "professional.signInAgain") {
        closeDetail();
        setRevision((value) => value + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!authorized) return <p className="p-6">{t("professional.denied")}</p>;
  return (
    <section>
      <DashboardHeader title={t("professional.review")} />
      <div className="grid gap-5">
      {error && <p role="alert" className="text-danger">{t(error)}</p>}
      {result && <p role="status">{t(`professional.${result}`)}</p>}
      {detail ? <div className="grid gap-4 rounded-xl border border-line bg-surface p-4">
        <button disabled={busy} onClick={closeDetail} className="min-h-11 justify-self-start underline">{t("professional.back")}</button>
        <h2 className="break-words text-xl font-semibold">{detail.applicant?.alias || detail.id}</h2>
        {detail.applicant?.email && <p className="break-words text-sm">{detail.applicant.email}</p>}
        <p>{t(`role.${detail.requested_role}`)} · {t(`professional.${detail.status}`)}</p>
        <div>
          <h3 className="font-semibold">{t("professional.credentials")}</h3>
          <p className="whitespace-pre-wrap break-words">{detail.credential_summary}</p>
        </div>
        {detail.review_reason && <div>
          <h3 className="font-semibold">{t("professional.reason")}</h3>
          <p className="whitespace-pre-wrap break-words">{detail.review_reason}</p>
        </div>}
        {detail.status === "pending" && <>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={verified} onChange={(event) => setVerified(event.target.checked)} />
            {t("professional.attest")}
          </label>
          <label className="grid gap-1">{t("professional.reason")}
            <textarea maxLength={4000} rows={4} autoComplete="off" value={reason} className="rounded-lg border border-line p-2"
              onChange={(event) => setReason(event.target.value)} aria-describedby="reason-help" />
          </label>
          <p id="reason-help" className="text-sm text-muted">{t("professional.reasonHelp")}</p>
          <div className="flex flex-wrap gap-3">
            <button disabled={busy || !verified} onClick={() => void decide(true)}
              className="min-h-11 rounded-lg bg-pink-700 px-4 text-white disabled:opacity-50">{t("professional.approve")}</button>
            <button disabled={busy || !reason.trim()} onClick={() => void decide(false)}
              className="min-h-11 rounded-lg border border-line px-4 disabled:opacity-50">{t("professional.reject")}</button>
          </div>
        </>}
      </div> : <>
        <label className="grid gap-1 justify-self-start">{t("professional.filter")}
          <select disabled={busy} value={filter} className="min-h-11 rounded-lg border border-line p-2"
            onChange={(event) => { setError(undefined); setResult(undefined); setFilter(event.target.value as ApplicationStatus); setOffset(0); }}>
            {states.map((status) => <option key={status} value={status}>{t(`professional.${status}`)}</option>)}
          </select>
        </label>
        {(loading || busy) && <p role="status">{t("common.loading")}</p>}
        {!loading && !error && !rows.length && <p>{t("professional.empty")}</p>}
        <ul className="grid gap-2">
          {rows.map((row) => <li key={row.id}>
            <button disabled={busy || loading} onClick={() => void open(row.id)}
              className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-start">
              <span>{t(`role.${row.requested_role}`)} · {t(`professional.${row.status}`)}</span>
              <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString(lang)}</time>
            </button>
          </li>)}
        </ul>
        <div className="flex gap-3">
          {offset > 0 && <button disabled={busy || loading} className="min-h-11 underline"
            onClick={() => { setError(undefined); setOffset(offset - pageSize); }}>{t("professional.previous")}</button>}
          {more && <button disabled={busy || loading} className="min-h-11 underline"
            onClick={() => { setError(undefined); setOffset(offset + pageSize); }}>{t("professional.next")}</button>}
        </div>
      </>}
      </div>
    </section>
  );
}
