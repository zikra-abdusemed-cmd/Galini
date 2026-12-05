"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { Modal } from "@/components/ui/Modal";
import { chatApi } from "@/lib/api/chat";
import { privacyApi } from "@/lib/api/privacy";
import { errorText, useI18n, type Key } from "@/lib/i18n";
import { usePrivacy } from "./PrivacyContext";
import { getQuickExit, QUICK_EXIT_DESTINATIONS, setQuickExit, type QuickExitKey } from "./quickExit";

const IDLE: { value: number | null; key: Key }[] = [
  { value: null, key: "priv.idle.off" }, { value: 1, key: "priv.idle.1" }, { value: 5, key: "priv.idle.5" }, { value: 15, key: "priv.idle.15" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-card border border-line bg-surface p-5 shadow-soft"><h2 className="text-lg font-semibold">{title}</h2><div className="mt-3 space-y-3">{children}</div></section>;
}

function PinField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <input id={id} type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        className="mt-1 h-11 w-full max-w-xs rounded-xl border border-line bg-background px-3 tracking-[0.3em]" />
    </div>
  );
}

export function PrivacyPage() {
  const { t } = useI18n();
  const { settings, setSettings } = usePrivacy();
  const [cur, setCur] = useState(""); const [pin, setPin] = useState(""); const [pin2, setPin2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false); const [rmPin, setRmPin] = useState(""); const [rmErr, setRmErr] = useState<string | null>(null);
  const [qe, setQe] = useState<QuickExitKey>("wikipedia");
  const [tr, setTr] = useState<{ available: boolean; consented: boolean } | null>(null);

  useEffect(() => { setQe(getQuickExit()); chatApi.translationStatus().then(setTr).catch(() => setTr(null)); }, []);
  if (!settings) return <p className="p-6 text-muted">{t("common.loading")}</p>;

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
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-16 pt-6 sm:px-6 lg:pt-10">
      <header>
        <h1 className="text-2xl font-semibold">{t("priv.title")}</h1>
        <p className="mt-1 text-muted">{t("priv.intro")}</p>
      </header>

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
          </div>
        </form>
        {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      </Section>

      <Section title={t("priv.idle.title")}>
        <p className="text-sm leading-relaxed text-muted">{settings.pin_set ? t("priv.idle.help") : t("priv.idle.needPin")}</p>
        <div role="radiogroup" aria-label={t("priv.idle.title")} className="grid gap-2 sm:grid-cols-2">
          {IDLE.map((o) => {
            const on = settings.idle_lock_minutes === o.value;
            return (
              <button key={String(o.value)} role="radio" aria-checked={on} disabled={!settings.pin_set}
                onClick={async () => { try { setSettings(await privacyApi.setIdle(o.value)); } catch (e) { fail(e); } }}
                className={`min-h-11 rounded-xl border px-4 text-left text-sm disabled:cursor-not-allowed disabled:text-muted ${on ? "border-pink-600 bg-pink-50 font-medium" : "border-line hover:bg-beige-50"}`}>
                {t(o.key)}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title={t("priv.qe.title")}>
        <p className="text-sm leading-relaxed text-muted">{t("priv.qe.body")}</p>
        <div role="radiogroup" aria-label={t("priv.qe.dest")} className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(QUICK_EXIT_DESTINATIONS) as QuickExitKey[]).map((k) => (
            <button key={k} role="radio" aria-checked={qe === k} onClick={() => { setQe(k); setQuickExit(k); }}
              className={`min-h-11 rounded-xl border px-4 text-left text-sm ${qe === k ? "border-pink-600 bg-pink-50 font-medium" : "border-line hover:bg-beige-50"}`}>
              {t(`priv.qe.${k}` as Key)}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t("priv.tr.title")}>
        {tr === null || !tr.available
          ? <p className="text-sm text-muted">{t("priv.tr.unavailable")}</p>
          : tr.consented
            ? <><p className="text-sm">{t("priv.tr.on")}</p>
                <Button variant="secondary" onClick={async () => { await chatApi.translationWithdraw(); setTr({ ...tr, consented: false }); }}>{t("tr.withdraw")}</Button></>
            : <p className="text-sm text-muted">{t("priv.tr.off")}</p>}
      </Section>

      <InlineNotice tone="warning">
        <h2 className="font-semibold">{t("priv.limits.title")}</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          {(["priv.limits.1", "priv.limits.2", "priv.limits.3", "priv.limits.4", "priv.limits.5"] as const).map((k) => <li key={k}>{t(k)}</li>)}
        </ul>
      </InlineNotice>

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
