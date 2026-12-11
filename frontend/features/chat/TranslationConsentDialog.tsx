"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import type { TranslationApi } from "./useTranslation";

export function TranslationConsentDialog({ tr }: { tr: TranslationApi }) {
  const { t } = useI18n();
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Key | null>(null);
  const close = () => { setAgree(false); setErr(null); tr.cancel(); };
  return (
    <Modal open={tr.asking} onClose={close} title={t("tr.consentTitle")}>
      <p className="text-sm leading-relaxed">{t("tr.consentIntro")}</p>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed">
        {(["tr.consent.1", "tr.consent.2", "tr.consent.3", "tr.consent.4"] as const).map((k) => <li key={k}>{t(k)}</li>)}
      </ul>
      <label className="mt-4 flex items-start gap-3 text-sm leading-relaxed">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-5 w-5 accent-[var(--color-pink-600)]" />
        <span>{t("tr.consentAgree")}</span>
      </label>
      {err && <p role="alert" className="mt-3 text-sm text-danger">{t(err)}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={close}>{t("common.cancel")}</Button>
        <Button disabled={!agree} loading={busy} onClick={async () => {
          setBusy(true);
          try { await tr.accept(); setAgree(false); } catch (e) { setErr(errorKey(e)); } finally { setBusy(false); }
        }}>{t("tr.consentOk")}</Button>
      </div>
    </Modal>
  );
}
