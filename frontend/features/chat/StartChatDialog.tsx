"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { chatApi } from "@/lib/api/chat";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import type { Professional } from "@/types/chat";
import { Avatar } from "./Avatar";

type Step = "choose" | "consent";

export function StartChatDialog({
  open, onClose, onStart, preset,
}: {
  open: boolean;
  onClose: () => void;
  onStart: (professionalId: string, consent: boolean, intro: string, consultationId?: string) => Promise<void>;
  preset?: { professional: Professional; consultationId?: string } | null;
}) {
  const { t } = useI18n();
  const [pros, setPros] = useState<Professional[] | null>(null);
  const [loadErr, setLoadErr] = useState<Key | null>(null);
  const [step, setStep] = useState<Step>("choose");
  const [pick, setPick] = useState<Professional | null>(null);
  const [consent, setConsent] = useState(false);
  const [intro, setIntro] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Key | null>(null);

  useEffect(() => {
    if (!open) return;
    if (preset) {
      setStep("consent"); setPick(preset.professional); setPros(null); setLoadErr(null);
    } else {
      setStep("choose"); setPick(null); setPros(null); setLoadErr(null);
      chatApi.professionals().then(setPros).catch((e) => setLoadErr(errorKey(e)));
    }
    setConsent(false); setIntro(""); setErr(null);
  }, [open, preset]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    if (!pick) return;
    setBusy(true); setErr(null);
    try { await onStart(pick.id, consent, intro, preset?.consultationId); onClose(); }
    catch (e) { setErr(errorKey(e)); }
    finally { setBusy(false); }
  };

  const alias = pick?.alias ?? "";
  return (
    <Modal open={open} onClose={onClose} title={step === "choose" ? t("start.chooseTitle") : t("start.consentTitle", { alias })}>
      {step === "choose" ? (
        <>
          <p className="text-sm leading-relaxed text-muted">{t("start.chooseBody")}</p>
          {loadErr && <p role="alert" className="mt-3 text-sm text-danger">{t(loadErr)}</p>}
          {!pros && !loadErr && <p className="mt-4 text-sm text-muted">{t("common.loading")}</p>}
          {pros && pros.length === 0 && <p className="mt-4 text-sm text-muted">{t("start.none")}</p>}
          <ul className="mt-4 grid gap-2">
            {pros?.map((p) => (
              <li key={p.id}>
                <button onClick={() => { setPick(p); setStep("consent"); }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left hover:bg-pink-50">
                  <Avatar alias={p.alias} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.alias}</span>
                    <span className="block truncate text-sm text-muted">{t(`role.${p.role}` as Key)}{p.languages && ` · ${p.languages}`}</span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <StatusBadge tone="success">{t("common.verified")}</StatusBadge>
                    {p.is_demo && <StatusBadge tone="warning">{t("common.demo")}</StatusBadge>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end"><Button variant="secondary" onClick={onClose}>{t("common.cancel")}</Button></div>
        </>
      ) : (
        <>
          <h3 className="text-sm font-semibold">{t("start.receive", { alias })}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            <li>{t("start.receive.alias")}</li>
            <li>{t("start.receive.messages")}</li>
          </ul>
          <h3 className="mt-4 text-sm font-semibold">{t("start.notShared")}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed"><li>{t("start.notShared.1")}</li></ul>
          <div className="mt-4"><InlineNotice>{t("start.notice")}</InlineNotice></div>
          <label htmlFor="intro" className="mt-4 block text-sm font-medium">{t("start.intro")}</label>
          <p className="text-xs text-muted">{t("start.introHelp")}</p>
          <textarea id="intro" value={intro} onChange={(e) => setIntro(e.target.value)} maxLength={4000} rows={3}
            className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2 text-sm" />
          <label className="mt-4 flex items-start gap-3 text-sm leading-relaxed">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 accent-[var(--color-pink-600)]" />
            <span>{t("start.check")}</span>
          </label>
          {err && <p role="alert" className="mt-3 text-sm text-danger">{t(err)}</p>}
          <div className={`mt-5 flex ${preset ? "justify-end" : "justify-between"} gap-2`}>
            {!preset && <Button variant="quiet" onClick={() => setStep("choose")}>{t("common.back")}</Button>}
            <Button disabled={!consent} loading={busy} onClick={submit}>{t("start.send")}</Button>
          </div>
        </>
      )}
    </Modal>
  );
}
