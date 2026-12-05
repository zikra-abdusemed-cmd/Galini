"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { Modal } from "@/components/ui/Modal";
import { LoadingState, PageHeader } from "@/components/ui/Feedback";
import { FieldLabel, Input } from "@/components/ui/Input";
import { chatApi } from "@/lib/api/chat";
import { privacyApi } from "@/lib/api/privacy";
import { errorText, useI18n, type Key } from "@/lib/i18n";
import { usePrivacy } from "./PrivacyContext";
import { useAuth } from "@/lib/auth/AuthContext";
import { getQuickExit, QUICK_EXIT_DESTINATIONS, setQuickExit, type QuickExitKey } from "./quickExit";

const IDLE: { value: number | null; key: Key }[] = [
  { value: null, key: "priv.idle.off" }, { value: 1, key: "priv.idle.1" }, { value: 5, key: "priv.idle.5" }, { value: 15, key: "priv.idle.15" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="min-w-0 space-y-3 border-t border-line pt-4"><h2 className="text-lg font-semibold">{title}</h2>{children}</section>;
}

function PinField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        className="max-w-xs tracking-[0.2em]" />
    </div>
  );
}

export function PrivacyPage() {
  const { t } = useI18n();
  const { settings, settingsFailed, setSettings, reload } = usePrivacy();
  const { lock } = useAuth();
  const [cur, setCur] = useState(""); const [pin, setPin] = useState(""); const [pin2, setPin2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false); const [rmPin, setRmPin] = useState(""); const [rmErr, setRmErr] = useState<string | null>(null);
  const [qe, setQe] = useState<QuickExitKey>("wikipedia");
  const [tr, setTr] = useState<{ available: boolean; consented: boolean } | null>(null);
  const [trFailed, setTrFailed] = useState(false);
  const [trSaving, setTrSaving] = useState(false);
  const [idleSaving, setIdleSaving] = useState(false);
  const [settingError, setSettingError] = useState<string | null>(null);

  const loadTranslation = useCallback(() => {
    setTrFailed(false);
    chatApi.translationStatus().then(setTr).catch(() => setTrFailed(true));
  }, []);
  useEffect(() => { setQe(getQuickExit()); loadTranslation(); }, [loadTranslation]);
  if (!settings) return settingsFailed ? (
    <div className="space-y-3">
      <p role="alert" className="text-danger">{t("err.generic")}</p>
      <Button variant="secondary" onClick={() => void reload()}>{t("guidance.retry")}</Button>
    </div>
  ) : <LoadingState label={t("priv.title")} />;

  const fail = (e: unknown) => setMsg({ ok: false, text: errorText(e, t) });

  const savePin = async () => {
    setMsg(null);
    if (!/^\d{4,8}$/.test(pin)) return setMsg({ ok: false, text: t("priv.pin.format") });
    if (pin !== pin2) return setMsg({ ok: false, text: t("priv.pin.mismatch") });
    setBusy(true);
    try { setSettings(await privacyApi.setPin(pin, settings.pin_set ? cur : undefined)); setCur(""); setPin(""); setPin2(""); setMsg({ ok: true, text: t("priv.pin.saved") }); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-4xl">
      <PageHeader title={t("priv.title")} description={t("priv.intro")} />
      <div className="grid items-start gap-6 md:grid-cols-2">
      <Section title={t("priv.pin.title")}>
        <p className="text-sm font-medium">{settings.pin_set ? t("priv.pin.statusSet") : t("priv.pin.statusNone")}</p>
        <p className="text-sm leading-relaxed text-muted">{t("priv.pin.help")}</p>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void savePin(); }}>
          {settings.pin_set && <PinField id="pin-cur" label={t("priv.pin.current")} value={cur} onChange={setCur} />}
          <PinField id="pin-new" label={t("priv.pin.new")} value={pin} onChange={setPin} />
          <PinField id="pin-new2" label={t("priv.pin.confirm")} value={pin2} onChange={setPin2} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={busy} disabled={!pin || !pin2 || (settings.pin_set && !cur)}>{settings.pin_set ? t("priv.pin.change") : t("priv.pin.set")}</Button>
            {settings.pin_set && <Button type="button" variant="secondary" onClick={() => { setRmPin(""); setRmErr(null); setRemoving(true); }}>{t("priv.pin.remove")}</Button>}
            {settings.pin_set && <Button type="button" variant="quiet" onClick={() => void lock().catch((error) => setSettingError(errorText(error, t)))}>{t("shell.lock")}</Button>}
          </div>
        </form>
        {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      </Section>

      <Section title={t("priv.idle.title")}>
        <p className="text-sm leading-relaxed text-muted">{settings.pin_set ? t("priv.idle.help") : t("priv.idle.needPin")}</p>
        <fieldset disabled={!settings.pin_set || idleSaving} className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">{t("priv.idle.title")}</legend>
          {IDLE.map((o) => {
            const on = settings.idle_lock_minutes === o.value;
            return (
              <label key={String(o.value)} className="flex min-h-control items-center gap-2 rounded-control border border-line px-3 text-sm has-[:checked]:bg-brand-soft has-[:disabled]:text-muted">
                <input type="radio" name="idle-lock" checked={on} className="h-4 w-4 shrink-0 accent-brand"
                  onChange={async () => {
                    setSettingError(null); setIdleSaving(true);
                    try { setSettings(await privacyApi.setIdle(o.value)); }
                    catch (e) { setSettingError(errorText(e, t)); } finally { setIdleSaving(false); }
                  }} />
                {t(o.key)}
              </label>
            );
          })}
        </fieldset>
        {idleSaving && <p role="status" className="text-sm text-muted">{t("common.wait")}</p>}
      </Section>

      <Section title={t("priv.qe.title")}>
        <p className="text-sm leading-relaxed text-muted">{t("priv.qe.body")}</p>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">{t("priv.qe.dest")}</legend>
          {(Object.keys(QUICK_EXIT_DESTINATIONS) as QuickExitKey[]).map((k) => (
            <label key={k} className="flex min-h-control items-center gap-2 rounded-control border border-line px-3 text-sm has-[:checked]:bg-brand-soft">
              <input type="radio" name="exit-destination" checked={qe === k} className="h-4 w-4 accent-brand" onChange={() => { setQe(k); setQuickExit(k); }} />
              {t(`priv.qe.${k}` as Key)}
            </label>
          ))}
        </fieldset>
      </Section>

      <Section title={t("priv.tr.title")}>
        {trFailed ? <><p role="alert" className="text-sm text-danger">{t("err.generic")}</p><Button variant="secondary" onClick={loadTranslation}>{t("guidance.retry")}</Button></>
          : tr === null ? <p role="status" className="text-sm text-muted">{t("common.loading")}</p>
          : !tr.available
          ? <p className="text-sm text-muted">{t("priv.tr.unavailable")}</p>
          : tr.consented
            ? <><p className="text-sm">{t("priv.tr.on")}</p>
                <Button variant="secondary" loading={trSaving} onClick={async () => {
                  setSettingError(null); setTrSaving(true);
                  try { await chatApi.translationWithdraw(); setTr({ ...tr, consented: false }); }
                  catch (error) { setSettingError(errorText(error, t)); } finally { setTrSaving(false); }
                }}>{t("tr.withdraw")}</Button></>
            : <p className="text-sm text-muted">{t("priv.tr.off")}</p>}
      </Section>
      </div>
      {settingError && <p role="alert" className="mt-4 text-sm text-danger">{settingError}</p>}

      <div className="mt-6">
      <InlineNotice tone="warning">
        <h2 className="font-semibold">{t("priv.limits.title")}</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          {(["priv.limits.1", "priv.limits.2", "priv.limits.3", "priv.limits.4", "priv.limits.5"] as const).map((k) => <li key={k}>{t(k)}</li>)}
        </ul>
      </InlineNotice>
      </div>

      <Modal open={removing} onClose={() => setRemoving(false)} title={t("priv.pin.removeTitle")}>
        <p className="text-sm text-muted">{t("priv.pin.removeBody")}</p>
        <div className="mt-3"><PinField id="pin-rm" label={t("priv.pin.current")} value={rmPin} onChange={setRmPin} /></div>
        {rmErr && <p role="alert" className="mt-2 text-sm text-danger">{rmErr}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRemoving(false)}>{t("common.cancel")}</Button>
          <Button variant="danger" disabled={rmPin.length < 4} onClick={async () => {
            try { setSettings(await privacyApi.removePin(rmPin)); setRemoving(false); setMsg({ ok: true, text: t("priv.pin.removed") }); }
            catch (e) { setRmErr(errorText(e, t)); }
          }}>{t("priv.pin.remove")}</Button>
        </div>
      </Modal>
    </div>
  );
}
