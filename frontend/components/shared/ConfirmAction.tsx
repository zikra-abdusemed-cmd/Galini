"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { errorKey, useI18n, type Key } from "@/lib/i18n";

export interface ConfirmSpec {
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  run: () => Promise<void>;
}

export function ConfirmAction({ spec, onClose }: { spec: ConfirmSpec | null; onClose: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Key | null>(null);
  const close = () => { setErr(null); onClose(); };
  return (
    <Modal open={spec !== null} onClose={close} title={spec?.title ?? ""}>
      <p className="text-sm leading-relaxed text-muted">{spec?.body}</p>
      {err && <p role="alert" className="mt-3 text-sm text-danger">{t(err)}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={close}>{t("common.cancel")}</Button>
        <Button
          variant={spec?.danger ? "danger" : "primary"}
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try { await spec?.run(); close(); } catch (e) { setErr(errorKey(e)); } finally { setBusy(false); }
          }}
        >
          {spec?.confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
