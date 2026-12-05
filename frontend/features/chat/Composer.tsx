"use client";
import { useRef, useState } from "react";
import { errorText, useI18n } from "@/lib/i18n";
import type { TranslationApi } from "./useTranslation";

const MAX = 4000; // matches backend limit

export function Composer({
  disabled, disabledReason, onSend, onTyping, tr,
}: {
  disabled: boolean;
  disabledReason?: string;
  onSend: (body: string) => void;
  onTyping: () => void;
  tr: TranslationApi;
}) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [original, setOriginal] = useState<string | null>(null); // draft before AI translation, so it can be restored
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);

  const resize = () => { const el = ref.current; if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; } };

  const submit = () => {
    const body = text.trim();
    if (!body || disabled) return;
    onSend(body);
    setText(""); setOriginal(null); setErr(null);
    requestAnimationFrame(() => { if (ref.current) ref.current.style.height = "auto"; });
  };

  const translateDraft = async (target: "en" | "am") => {
    const src = text.trim();
    if (!src) return;
    setErr(null);
    if (!(await tr.ensure())) return;
    setBusy(true);
    try {
      const r = await tr.draft(src, target);
      setOriginal(src);
      setText(r.translation); // goes into the box for the person to read and edit. It is NEVER sent automatically.
      requestAnimationFrame(resize);
    } catch (e) { setErr(errorText(e, t)); } finally { setBusy(false); }
  };

  if (disabled) {
    return <div className="border-t border-line bg-beige-50 px-4 py-4 text-center text-sm text-muted">{disabledReason}</div>;
  }

  return (
    <div className="border-t border-line bg-surface pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {(original !== null || err || (tr.available && text.trim())) && (
        <div className="flex flex-wrap items-center gap-2 px-3 pt-2">
          {original !== null && <p className="w-full text-xs text-muted">{t("tr.draftNotice")}</p>}
          {err && <p role="alert" className="w-full text-xs text-danger">{err}</p>}
          {tr.available && text.trim() && (
            <>
              <button type="button" disabled={busy} aria-label={t("tr.draftToEnLabel")} onClick={() => translateDraft("en")}
                className="min-h-9 rounded-full border border-line bg-background px-3 text-xs font-medium hover:bg-pink-50 disabled:text-muted">
                {busy ? t("tr.translating") : t("tr.draftToEn")}
              </button>
              <button type="button" disabled={busy} aria-label={t("tr.draftToAmLabel")} onClick={() => translateDraft("am")}
                className="min-h-9 rounded-full border border-line bg-background px-3 text-xs font-medium hover:bg-pink-50 disabled:text-muted">
                {busy ? t("tr.translating") : t("tr.draftToAm")}
              </button>
            </>
          )}
          {original !== null && (
            <button type="button" onClick={() => { setText(original); setOriginal(null); requestAnimationFrame(resize); }}
              className="min-h-9 rounded-full px-3 text-xs font-medium text-pink-600 underline">{t("tr.restore")}</button>
          )}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-end gap-2 px-3 pt-2">
        <label htmlFor="composer" className="sr-only">{t("composer.label")}</label>
        <textarea
          id="composer" ref={ref} rows={1} value={text} maxLength={MAX}
          placeholder={t("composer.placeholder")} autoComplete="off" autoCorrect="off" spellCheck={false} dir="auto"
          onChange={(e) => { setText(e.target.value); setOriginal(null); resize(); onTyping(); }}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter adds a line. Skip while an IME composition is active (matters for Fidel input too).
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
          }}
          className="max-h-40 min-h-control min-w-0 flex-1 resize-none rounded-control border border-control bg-background px-3 py-2 text-base leading-relaxed placeholder:text-muted"
        />
        <button
          type="submit" disabled={!text.trim()} aria-label={t("composer.send")}
          className="grid h-control w-control shrink-0 place-items-center rounded-control bg-brand text-on-action transition-colors enabled:hover:bg-brand-hover disabled:bg-disabled disabled:text-disabled-ink"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </form>
    </div>
  );
}
