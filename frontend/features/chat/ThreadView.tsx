"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Languages } from "lucide-react";
import { ConfirmAction, type ConfirmSpec } from "@/components/shared/ConfirmAction";
import { Button } from "@/components/ui/Button";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import type { ChatMessage, Conversation } from "@/types/chat";
import { Avatar } from "./Avatar";
import { Composer } from "./Composer";
import { MessageBubble, type TranslationView } from "./MessageBubble";
import { planAutoTranslations } from "./autoTranslate";
import { TIMER_OPTIONS, dayLabel, timerKey } from "./labels";
import type { TargetLanguage, TranslationApi } from "./useTranslation";
import type { Thread } from "./useChat";

export interface ThreadActions {
  respond: (a: "accept" | "decline") => Promise<void>;
  end: () => Promise<void>;
  block: () => Promise<void>;
  remove: () => Promise<void>;
  setTimer: (s: number | null) => Promise<void>;
}

export function ThreadView({
  conv, thread, isTyping, actions, onBack, onSend, onRetry, onTyping, onLoadOlder, tr,
}: {
  conv: Conversation;
  thread: Thread | undefined;
  isTyping: boolean;
  actions: ThreadActions;
  onBack: () => void;
  onSend: (body: string) => void;
  onRetry: (m: ChatMessage) => void;
  onTyping: () => void;
  onLoadOlder: () => void;
  tr: TranslationApi;
}) {
  const { t, lang } = useI18n();
  const [translations, setTranslations] = useState<Record<string, TranslationView>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);
  const [timerOpen, setTimerOpen] = useState(false);
  const [responding, setResponding] = useState<"accept" | "decline" | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [translationSettingsOpen, setTranslationSettingsOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  // Session-level dedup: messageId + targetLanguage. Prevents duplicate auto-translation
  // requests from rerenders or repeated real-time events.
  const autoTranslatedRef = useRef<Set<string>>(new Set());
  // Every message id ever rendered is marked seen, even while auto-translation is off.
  // Only messages that arrive AFTER it is enabled are auto-translated — enabling the
  // setting must never fan out requests for the whole loaded history.
  const seenRef = useRef<Set<string>>(new Set());
  const isSurvivor = conv.my_role === "survivor";
  // The user's preferred translation language: explicit choice from translation
  // settings, falling back to the interface language when none was picked.
  const preferredTarget: TargetLanguage = tr.autoTargetLanguage ?? (lang as TargetLanguage);
  const closed = conv.status === "ended" || conv.status === "declined" || conv.status === "blocked";

  // hide disappearing messages the moment they expire (the server also deletes them)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);
  const items = useMemo(
    () => (thread?.items ?? []).filter((m) => !m.expires_at || Date.parse(m.expires_at) > now),
    [thread?.items, now],
  );

  // ---- automatic translation of NEW incoming messages only ----
  useEffect(() => {
    for (const m of planAutoTranslations(items, seenRef.current, autoTranslatedRef.current, tr.autoEnabled && tr.available && tr.consented, preferredTarget)) {
      void requestTranslation(m, preferredTarget);
    }
  }, [items, tr.autoEnabled, tr.available, tr.consented, preferredTarget]); // eslint-disable-line react-hooks/exhaustive-deps

  const requestTranslation = async (m: ChatMessage, target: TargetLanguage) => {
    if (!(await tr.ensure())) return;
    const key = `${m.id}:${target}`;
    setTranslations((x) => ({ ...x, [key]: { status: "loading" } }));
    try {
      const r = await tr.message(conv.id, m.id, target);
      setTranslations((x) => ({ ...x, [key]: { status: "done", text: r.translation, aiGenerated: r.ai_generated } }));
    } catch (e) {
      setTranslations((x) => ({ ...x, [key]: { status: "error", error: errorKey(e) } }));
    }
  };

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menuOpen]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [items.length, isTyping, conv.id]);

  const sentWhilePending = conv.status === "pending" && isSurvivor && items.some((m) => m.from_me);
  const composerDisabled = closed || (conv.status === "pending" && (!isSurvivor || sentWhilePending));
  const disabledReason = closed
    ? t("thread.closed")
    : !isSurvivor
      ? t("thread.acceptFirst")
      : t("thread.sentWaiting", { alias: conv.counterpart.alias });

  // One button per message: Translate -> toggles original/translation -> retry on error.
  const translateMsg = async (m: ChatMessage) => {
    const key = `${m.id}:${preferredTarget}`;
    const cur = translations[key];
    if (cur?.status === "loading") return; // button is disabled too; belt and braces
    if (cur?.status === "done") {
      // Toggle between original and translation without another provider call.
      setTranslations((x) => ({ ...x, [key]: { ...cur, hidden: !cur.hidden } }));
      return;
    }
    await requestTranslation(m, preferredTarget);
  };

  const ask = (spec: ConfirmSpec) => { setMenuOpen(false); setConfirm(spec); };

  const grouped = items.map((m, i) => ({ m, newDay: i === 0 || dayLabel(items[i - 1]!.created_at, lang, t) !== dayLabel(m.created_at, lang, t) }));

  return (
    <section aria-label={t("chat.convLabel", { alias: conv.counterpart.alias })} className="flex h-full min-h-0 flex-col bg-beige-50">
      <header className="product-paper flex items-center gap-3 border-b border-line px-3 py-2.5">
        <button onClick={onBack} aria-label={t("thread.back")} className="grid h-11 w-11 place-items-center rounded-full hover:bg-pink-50 md:hidden">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <Avatar alias={conv.counterpart.alias} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold leading-tight">{conv.counterpart.alias}</h2>
          <p className="truncate text-xs text-muted" aria-live="polite">
            {isTyping ? t("thread.typing") : t(`role.${conv.counterpart.role}` as Key)}
            {!isTyping && conv.counterpart.verified && ` · ${t("common.verified")}`}
          </p>
        </div>
        {conv.disappearing_seconds && <StatusBadge>⏳ {t(timerKey(conv.disappearing_seconds))}</StatusBadge>}
        <button type="button" aria-label={t("menu.translation")} title={t("menu.translation")}
          className="product-action inline-flex shrink-0 items-center justify-center gap-2 px-3 text-sm" data-variant="secondary"
          onClick={() => setTranslationSettingsOpen(true)}>
          <Languages size={18} aria-hidden="true" /><span className="hidden xl:inline">{t("menu.translation")}</span>
        </button>
        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={t("thread.options")}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="grid h-11 w-11 place-items-center rounded-full hover:bg-pink-50"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="19" r="1.6" /></svg>
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} aria-hidden="true" />
              <div role="menu" className="absolute right-0 top-12 z-20 w-64 rounded-xl border border-line bg-surface p-1 shadow-soft">
                {isSurvivor && conv.status !== "pending" && !closed && (
                  <MenuItem onClick={() => { setMenuOpen(false); setTimerOpen(true); }}>{t("menu.timer", { value: t(timerKey(conv.disappearing_seconds)) })}</MenuItem>
                )}
                {!closed && (
                  <MenuItem onClick={() => ask({
                    title: t("confirm.end.title"),
                    body: t("confirm.end.body"),
                    confirmLabel: t("confirm.end.label"),
                    run: actions.end,
                  })}>{t("menu.end")}</MenuItem>
                )}
                {isSurvivor && !closed && (
                  <MenuItem onClick={() => ask({
                    title: t("confirm.block.title", { alias: conv.counterpart.alias }),
                    body: t("confirm.block.body"),
                    confirmLabel: t("confirm.block.label"),
                    danger: true,
                    run: actions.block,
                  })}>{t("menu.block")}</MenuItem>
                )}
                {isSurvivor && (
                  <MenuItem danger onClick={() => ask({
                    title: t("confirm.delete.title"),
                    body: t("confirm.delete.body"),
                    confirmLabel: t("confirm.delete.label"),
                    danger: true,
                    run: actions.remove,
                  })}>{t("menu.delete")}</MenuItem>
                )}
              </div>
            </>
          )}
        </div>
      </header>

      <Modal open={translationSettingsOpen} onClose={() => setTranslationSettingsOpen(false)} title={t("tr.settingsTitle")}>
        {!tr.available && <div role="status" className="mb-3 rounded-xl bg-beige-50 p-3 text-sm">
          {t(tr.availability === "loading" ? "common.loading" : tr.availability === "unconfigured" ? "priv.tr.unavailable" : "err.TRANSLATION_UNAVAILABLE")}
          {tr.availability !== "loading" && <button type="button" className="ml-2 underline" onClick={tr.retryStatus}>{t("dash.retry")}</button>}
        </div>}
        <p className="text-sm leading-relaxed">{t("tr.settingsIntro")}</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
          {(["tr.settings.1", "tr.settings.2", "tr.settings.3"] as const).map((k) => <li key={k}>{t(k)}</li>)}
        </ul>
        <label className="mt-4 flex items-start gap-3 text-sm leading-relaxed">
          <input
            type="checkbox"
            checked={tr.autoEnabled}
            disabled={tr.autoLoading || (!tr.available && !tr.autoEnabled)}
            onChange={async (e) => {
              const enabled = e.target.checked;
              // Enabling auto-translation is a separate explicit opt-in: require the
              // third-party processing disclosure first, then persist the choice.
              if (enabled && !(await tr.ensure())) return;
              await tr.setAutomaticTranslation(enabled, preferredTarget);
            }}
            className="mt-1 h-5 w-5 accent-[var(--color-pink-600)]"
          />
          <span>{t("tr.autoEnable")}</span>
        </label>
        {tr.autoError && <p role="alert" className="mt-2 text-sm text-danger">{t(tr.autoError)}</p>}
        <div className="mt-3">
          <label className="block text-xs text-muted mb-1">{t("tr.targetLanguage")}</label>
          <select
            value={preferredTarget}
            onChange={(e) => void tr.setAutomaticTranslation(tr.autoEnabled, e.target.value as "en" | "am" | "om" | "ti")}
            disabled={tr.autoLoading}
            aria-label={t("tr.targetLanguage")}
            className="product-field px-3 py-2 text-sm disabled:cursor-not-allowed disabled:text-muted"
          >
            {[
              { code: "en", label: t("tr.langEn") },
              { code: "am", label: t("tr.langAm") },
              { code: "om", label: t("tr.langOm") },
              { code: "ti", label: t("tr.langTi") },
            ].map((o) => (
              <option key={o.code} value={o.code}>{o.label}</option>
            ))}
          </select>
        </div>
        {tr.autoLoading && <p className="mt-2 text-xs text-muted">{t("common.wait")}</p>}
      </Modal>

      <div
        ref={scroller}
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-4"
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          <details className="product-disclosure rounded-xl border border-beige-300 bg-beige-100 px-3 py-2 text-sm">
            <summary className="cursor-pointer font-medium">{t("about.summary")}</summary>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed text-ink">
              {(["about.1", "about.2", "about.3", "about.4", "about.5"] as const).map((k) => <li key={k}>{t(k, { alias: conv.counterpart.alias })}</li>)}
            </ul>
          </details>

          {thread?.hasMore && <div className="text-center"><Button variant="quiet" onClick={onLoadOlder}>{t("thread.loadEarlier")}</Button></div>}
          {thread && !thread.loaded && <p className="py-8 text-center text-sm text-muted">{t("common.loading")}</p>}

          {conv.status === "pending" && !isSurvivor && (
            <div className="rounded-card border border-pink-200 bg-surface p-4 shadow-soft">
              <p className="font-medium">{t("thread.pendingTitle", { alias: conv.counterpart.alias })}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {t("thread.pendingBody")}
              </p>
              <div className="mt-3 flex gap-2">
                <Button loading={responding === "accept"} onClick={async () => { setResponding("accept"); try { await actions.respond("accept"); } finally { setResponding(null); } }}>{t("thread.accept")}</Button>
                <Button variant="secondary" loading={responding === "decline"} onClick={async () => { setResponding("decline"); try { await actions.respond("decline"); } finally { setResponding(null); } }}>{t("thread.decline")}</Button>
              </div>
            </div>
          )}

          {grouped.map(({ m, newDay }) => (
            <div key={m.id} className="flex flex-col gap-2">
              {newDay && <div className="my-1 self-center rounded-full bg-beige-100 px-3 py-0.5 text-xs text-muted">{dayLabel(m.created_at, lang, t)}</div>}
              <MessageBubble m={m} onRetry={onRetry} canTranslate={tr.available} translation={translations[`${m.id}:${preferredTarget}`]} onTranslate={translateMsg} />
            </div>
          ))}

          {thread?.loaded && items.length === 0 && conv.status !== "pending" && (
            <p className="py-8 text-center text-sm text-muted">{t("thread.noMessages")}</p>
          )}
          {isTyping && <div className="self-start rounded-bubble border border-line bg-surface px-3 py-1.5 text-sm text-muted" aria-hidden="true">•••</div>}
          {conv.status === "pending" && isSurvivor && !sentWhilePending && (
            <InlineNotice>{t("thread.pendingNotice", { alias: conv.counterpart.alias })}</InlineNotice>
          )}
        </div>
      </div>

      <Composer disabled={composerDisabled} disabledReason={disabledReason} onSend={onSend} onTyping={onTyping} tr={tr} />

      <ConfirmAction spec={confirm} onClose={() => setConfirm(null)} />
      <Modal open={timerOpen} onClose={() => setTimerOpen(false)} title={t("timer.title")}>
        <p className="text-sm leading-relaxed text-muted">{t("timer.body")}</p>
        <div className="mt-4 grid gap-2" role="radiogroup" aria-label={t("timer.group")}>
          {TIMER_OPTIONS.map((o) => (
            <button
              key={String(o.value)}
              role="radio"
              aria-checked={conv.disappearing_seconds === o.value}
              onClick={async () => { await actions.setTimer(o.value); setTimerOpen(false); }}
              className={`min-h-11 rounded-xl border px-4 text-left text-sm ${conv.disappearing_seconds === o.value ? "border-pink-600 bg-pink-50 font-medium" : "border-line hover:bg-beige-50"}`}
            >
              {t(o.key)}
            </button>
          ))}
        </div>
      </Modal>
    </section>
  );
}

function MenuItem({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button role="menuitem" onClick={onClick} className={`block min-h-11 w-full rounded-lg px-3 text-left text-sm hover:bg-pink-50 ${danger ? "text-danger" : ""}`}>
      {children}
    </button>
  );
}
