"use client";
import { useEffect, useRef, useState } from "react";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { chatApi } from "@/lib/api/chat";
import { useI18n } from "@/lib/i18n";
import type { Professional } from "@/types/chat";
import { ConversationList } from "./ConversationList";
import { StartChatDialog } from "./StartChatDialog";
import { ThreadView } from "./ThreadView";
import { TranslationConsentDialog } from "./TranslationConsentDialog";
import { useChat } from "./useChat";
import { useTranslation } from "./useTranslation";

/** Renders inside the shared AppShell (header, language, lock, quick exit). Only mounted while signed in and unlocked. */
export function ChatApp() {
  const { t } = useI18n();
  const chat = useChat();
  const tr = useTranslation(!!chat.me);
  const [starting, setStarting] = useState(false);
  const [preset, setPreset] = useState<{ professional: Professional; consultationId?: string } | null>(null);
  const linkHandled = useRef(false);
  const { me } = chat;

  // Deep links: survivors arrive with ?professional=<id>&consultation=<id> from a consultation;
  // professionals arrive with ?consultation=<id> and we select the matching thread.
  const linkProfessional = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("professional") : null;
  const linkConsultation = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("consultation") : null;
  const isSurvivor = me?.role === "survivor";

  useEffect(() => {
    if (linkHandled.current || !me || !isSurvivor || !linkProfessional) return;
    linkHandled.current = true;
    chatApi.professionals()
      .then((pros) => {
        const pro = pros.find((p) => p.id === linkProfessional);
        if (pro) {
          setPreset({ professional: pro, consultationId: linkConsultation ?? undefined });
          setStarting(true);
        }
      })
      .catch(() => {});
  }, [me, isSurvivor, linkProfessional, linkConsultation]);

  useEffect(() => {
    if (!linkConsultation || isSurvivor || chat.selectedId) return;
    const match = chat.convs.find((c) => c.consultation_id === linkConsultation);
    if (match) chat.select(match.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.convs, linkConsultation, isSurvivor, chat.selectedId]);

  if (!me) return null;

  const selected = chat.convs.find((c) => c.id === chat.selectedId) ?? null;
  const typingNow = selected ? chat.typing[selected.id] !== undefined : false;

  return (
    <div className="product-paper flex h-full min-w-0 flex-col">
      {(!chat.online || chat.error) && (
        <div className="px-3 pt-2">
          {!chat.online && <InlineNotice role="status" tone="warning">{t("shell.offline")}</InlineNotice>}
          {chat.error && (
            <div className="mt-2"><InlineNotice role="alert" tone="danger">
              {chat.error} <button className="ml-2 underline" onClick={() => chat.setError(null)}>{t("common.dismiss")}</button>
            </InlineNotice></div>
          )}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <aside className={`${selected ? "hidden md:flex" : "flex"} min-h-0 min-w-0 flex-col product-paper border-r border-line`}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <h1 className="font-display text-xl">{t("chat.conversations")}</h1>
            {isSurvivor && (
              <button data-variant="primary" onClick={() => setStarting(true)} className="product-action inline-flex items-center px-3 text-sm font-semibold">{t("chat.new")}</button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ConversationList conversations={chat.convs} selectedId={chat.selectedId} onSelect={chat.select} canStart={isSurvivor} onNew={() => setStarting(true)} />
          </div>
        </aside>

        <div className={`${selected ? "block" : "hidden md:block"} min-h-0 min-w-0`}>
          {selected ? (
            <ThreadView
              key={selected.id}
              conv={selected}
              thread={chat.threads[selected.id]}
              isTyping={typingNow}
              tr={tr}
              onBack={() => chat.select(null)}
              onSend={(b) => chat.send(selected.id, b)}
              onRetry={(m) => chat.send(selected.id, m.body, m.id)}
              onTyping={() => chat.sendTyping(selected.id)}
              onLoadOlder={() => chat.loadOlder(selected.id)}
              actions={{
                respond: (a) => chat.actions.respond(selected.id, a),
                end: () => chat.actions.end(selected.id),
                block: () => chat.actions.block(selected.id),
                remove: () => chat.actions.remove(selected.id),
                setTimer: (s) => chat.actions.setTimer(selected.id, s),
              }}
            />
          ) : (
            <div className="grid h-full place-items-center bg-beige-50 p-8 text-center text-muted">
              <p>{t("chat.select")}<br />{t("chat.selectNote")}</p>
            </div>
          )}
        </div>
      </div>

      {isSurvivor && <StartChatDialog open={starting} onClose={() => { setStarting(false); setPreset(null); }} onStart={chat.actions.start} preset={preset} />}
      <TranslationConsentDialog tr={tr} />
    </div>
  );
}
