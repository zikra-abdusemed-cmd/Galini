"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { useI18n, type Key } from "@/lib/i18n";
import { applications, applicationError, roles, type Application, type ApplicationRole } from "@/features/professional-applications/api";

export default function ProfessionalApplicationPage() {
  const { me } = useAuth();
  const { t } = useI18n();
  const [current, setCurrent] = useState<Application | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key>();
  const [role, setRole] = useState<ApplicationRole>("lawyer");
  const [summary, setSummary] = useState("");
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false);

  useEffect(() => {
    if (!me || me.is_demo) return;
    let active = true;
    applications.mine().then((value) => {
      if (active) { setCurrent(value); setAvailable(true); }
    }).catch((cause) => {
      if (active) setError(applicationError(cause));
    }).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [me]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      setCurrent(await applications.submit(role, summary));
      setSummary("");
    } catch (cause) {
      setError(applicationError(cause));
      if (applicationError(cause) === "professional.duplicate") {
        await applications.mine().then(setCurrent).catch(() => {});
      }
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    setBusy(true);
    setError(undefined);
    try {
      setCurrent(await applications.withdraw());
      setConfirmWithdrawal(false);
    } catch (cause) {
      setError(applicationError(cause));
      await applications.mine().then(setCurrent).catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  if (!me || me.is_demo) return <p className="p-6">{t("professional.denied")}</p>;
  return (
    <section className="mx-auto grid max-w-2xl gap-5 p-5 sm:p-8">
      <h1 className="font-display text-3xl">{t("professional.title")}</h1>
      {error && <p role="alert" className="text-danger">{t(error)}</p>}
      {!loaded && <p role="status">{t("common.loading")}</p>}
      {current && <div className="grid gap-3 rounded-xl border border-line bg-surface p-4">
        <p role="status">{t(`role.${current.requested_role}`)} · {t(`professional.${current.status}`)}</p>
        {current.status === "pending" && (confirmWithdrawal ? <>
          <p>{t("professional.confirmWithdrawal")}</p>
          <div className="flex flex-wrap gap-3">
            <button disabled={busy} className="min-h-11 rounded-lg border border-line px-3" onClick={withdraw}>{t("professional.withdraw")}</button>
            <button disabled={busy} className="min-h-11 px-3" onClick={() => setConfirmWithdrawal(false)}>{t("common.cancel")}</button>
          </div>
        </> : <button className="min-h-11 justify-self-start rounded-lg border border-line px-3"
          onClick={() => setConfirmWithdrawal(true)}>{t("professional.withdraw")}</button>)}
      </div>}
      {available && me.role === "survivor" && current?.status !== "pending" && (
        <form onSubmit={submit} className="grid gap-4 rounded-xl border border-line bg-surface p-4">
          <label className="grid gap-1">{t("professional.role")}
            <select className="min-h-11 rounded-lg border border-line p-2" value={role}
              onChange={(event) => setRole(event.target.value as ApplicationRole)}>
              {roles.map((value) => <option key={value} value={value}>{t(`role.${value}`)}</option>)}
            </select>
          </label>
          <label className="grid gap-1">{t("professional.credentials")}
            <textarea required maxLength={4000} rows={5} aria-describedby="credential-help" autoComplete="off"
              className="rounded-lg border border-line p-2" value={summary} onChange={(event) => setSummary(event.target.value)} />
          </label>
          <p id="credential-help" className="text-sm text-muted">{t("professional.credentialHelp")}</p>
          <button disabled={busy || !summary.trim()} className="min-h-11 justify-self-start rounded-lg bg-pink-700 px-4 text-white disabled:opacity-50">
            {t("professional.submit")}
          </button>
        </form>
      )}
      {loaded && !error && !current && me.role !== "survivor" && <p>{t("professional.empty")}</p>}
    </section>
  );
}
