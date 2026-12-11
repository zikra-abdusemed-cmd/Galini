"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";

/** Native <dialog>: focus trapping, Escape-to-close and aria-modal come from the browser. */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { t } = useI18n();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className="product-dialog product-paper w-full max-w-lg rounded-card border border-line p-0 text-ink shadow-soft"
    >
      {open && (
        <div className="max-h-[85dvh] overflow-y-auto p-5 sm:p-6">
          <button type="button" onClick={onClose} aria-label={t("common.dismiss")} className="float-right -mr-2 -mt-2 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-pink-50">✕</button>
          <h2 id={titleId} className="font-display text-xl">{title}</h2>
          <div className="mt-3">{children}</div>
        </div>
      )}
    </dialog>
  );
}
