"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ConfirmAction, type ConfirmSpec } from "@/components/shared/ConfirmAction";
import { Button } from "@/components/ui/Button";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { errorText, useI18n, type Key } from "@/lib/i18n";
import type { ChatMessage, Conversation } from "@/types/chat";
import { Avatar } from "./Avatar";
import { Composer } from "./Composer";
import { MessageBubble, type TranslationView } from "./MessageBubble";
import { TIMER_OPTIONS, dayLabel, timerKey } from "./labels";
import type { TranslationApi } from "./useTranslation";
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
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const isSurvivor = conv.my_role === "survivor";
  const closed = conv.status === "ended" || conv.status === "declined" || conv.status === "blocked";

  // hide disappearing messages the moment they expire (the server also deletes them)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);
  const items = useMemo(
    () => (thread?.items ?? []).filter((m) => !m.expires_at || Date.parse(m.expires_at) > now),
    [thread?.items, now],
  );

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

  const translateMsg = async (m: ChatMessage) => {
    if (!(await tr.ensure())) return;
    setTranslations((x) => ({ ...x, [m.id]: { status: "loading" } }));
    try {
      const r = await tr.message(conv.id, m.id, lang); // target = the language of the interface
      setTranslations((x) => ({ ...x, [m.id]: { status: "done", text: r.translation, aiGenerated: r.ai_generated } }));
    } catch (e) {
      setTranslations((x) => ({ ...x, [m.id]: { status: "error", error: errorText(e, t) } }));
    }
  };
  const hideTranslation = (m: ChatMessage) => setTranslations((x) => { const { [m.id]: _gone, ...rest } = x; return rest; });

  const ask = (spec: ConfirmSpec) => { setMenuOpen(false); setConfirm(spec); };

  const grouped = items.map((m, i) => ({ m, newDay: i === 0 || dayLabel(items[i - 1]!.created_at, lang, t) !== dayLabel(m.created_at, lang, t) }));

  return (
    <section aria-label={t("chat.convLabel", { alias: conv.counterpart.alias })} className="flex h-full min-h-0 flex-col bg-beige-50">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-3 py-2.5">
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

      <div
        ref={scroller}
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-4"
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          <details className="rounded-xl border border-beige-300 bg-beige-100 px-3 py-2 text-sm">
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
                They agreed to share their chosen alias and the messages they write here. Nothing else has been shared.
                You can end the conversation at any time.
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
              <MessageBubble m={m} onRetry={onRetry} canTranslate={tr.available} translation={translations[m.id]} onTranslate={translateMsg} onHideTranslation={hideTranslation} />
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
