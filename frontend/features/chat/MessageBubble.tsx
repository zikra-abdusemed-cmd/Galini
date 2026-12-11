"use client";
import { useI18n, type Key } from "@/lib/i18n";
import type { ChatMessage } from "@/types/chat";
import { clock } from "./labels";

export interface TranslationView { status: "loading" | "done" | "error"; text?: string; aiGenerated?: boolean; error?: Key; hidden?: boolean }

function translateLabel(t: (k: Key) => string, v?: TranslationView): string {
  if (!v) return t("tr.translate");
  if (v.status === "loading") return t("tr.translating");
  if (v.status === "done") return v.hidden ? t("tr.showTranslation") : t("tr.showOriginal");
  return t("tr.translate"); // error: clicking retries
}

function Receipt({ m }: { m: ChatMessage }) {
  const { t } = useI18n();
  if (m.local === "sending") return <span className="opacity-80">{t("msg.sending")}</span>;
  if (m.read) return <span title={t("msg.read")}><span aria-hidden="true">✓✓</span><span className="sr-only">{t("msg.read")}</span></span>;
  return <span title={t("msg.sent")}><span aria-hidden="true">✓</span><span className="sr-only">{t("msg.sent")}</span></span>;
}

export function MessageBubble({
  m, onRetry, canTranslate, translation, onTranslate,
}: {
  m: ChatMessage;
  onRetry: (m: ChatMessage) => void;
  canTranslate: boolean;
  translation?: TranslationView;
  onTranslate: (m: ChatMessage) => void;
}) {
  const { t, lang } = useI18n();
  const mine = m.from_me;
  return (
    <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
      <div
        className={`max-w-[82%] rounded-bubble px-3.5 py-2 shadow-soft sm:max-w-[70%] ${
          mine ? "rounded-br-md bg-pink-600 text-white" : "rounded-bl-md border border-line bg-surface text-ink"
        } ${m.local === "failed" ? "ring-2 ring-danger" : ""}`}
      >
        {/* React escapes text; whitespace-pre-wrap keeps line breaks. Never use dangerouslySetInnerHTML for bodies. */}
        <p className="whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed">{m.body}</p>

        {translation && translation.status === "done" && !translation.hidden && (
          <div className={`mt-2 border-t pt-2 ${mine ? "border-white/30" : "border-line"}`}>
            <p className="whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed">{translation.text}</p>
            <p className={`mt-1 text-[0.7rem] ${mine ? "text-pink-50" : "text-muted"}`}>
              {translation.aiGenerated === false ? t("tr.alreadyThere") : t("tr.label")}
            </p>
          </div>
        )}
        {translation && translation.status !== "done" && (
          <div className={`mt-2 border-t pt-2 ${mine ? "border-white/30" : "border-line"}`}>
            {translation.status === "loading" && <p className="text-sm opacity-80">{t("tr.translating")}</p>}
            {translation.status === "error" && <p role="alert" className={`text-sm ${mine ? "text-white" : "text-danger"}`}>{t(translation.error ?? "err.generic")}</p>}
          </div>
        )}

        <div className={`mt-0.5 flex items-center justify-end gap-2 text-[0.7rem] ${mine ? "text-pink-50" : "text-muted"}`}>
          {m.expires_at && <span title={t("msg.disappearing")}>⏳<span className="sr-only">{t("msg.disappearing")}</span></span>}
          <time dateTime={m.created_at}>{clock(m.created_at, lang)}</time>
          {mine && m.local !== "failed" && <Receipt m={m} />}
        </div>
        {m.local === "failed" && (
          <div role="alert" className="mt-1 flex items-center justify-end gap-2 text-xs">
            <span className={mine ? "text-white" : "text-danger"}>{t("msg.notSent")}</span>
            <button onClick={() => onRetry(m)} className="rounded-md bg-white/90 px-2 py-0.5 font-medium text-danger underline">{t("msg.retry")}</button>
          </div>
        )}
      </div>
      {canTranslate && !m.local && (
        <button
          onClick={() => onTranslate(m)}
          disabled={translation?.status === "loading"}
          aria-label={translateLabel(t, translation)}
          className="mt-0.5 min-h-8 rounded-md px-2 text-xs font-medium text-pink-600 hover:bg-pink-50 disabled:text-muted"
        >
          {translateLabel(t, translation)}
        </button>
      )}
    </div>
  );
}
