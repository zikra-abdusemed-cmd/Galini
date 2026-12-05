"use client";
import { useState } from "react";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/Feedback";
import { useI18n } from "@/lib/i18n";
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
  const { me } = chat;
  if (!me) return null;

  const isSurvivor = me.role === "survivor";
  const selected = chat.convs.find((c) => c.id === chat.selectedId) ?? null;
  const typingNow = selected ? chat.typing[selected.id] !== undefined : false;

  return (
    <div className="flex h-full flex-col">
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

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(14rem,26%)_minmax(0,1fr)]">
        <aside className={`${selected ? "hidden md:flex" : "flex"} min-h-0 min-w-0 flex-col border-r border-line bg-surface`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h1 className="text-lg font-semibold">{t("chat.conversations")}</h1>
            {isSurvivor && (
              <Button onClick={() => setStarting(true)}>{t("chat.new")}</Button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {chat.listState === "loading" ? <LoadingState label={t("chat.conversations")} />
              : chat.listState === "failed" ? <div className="p-4"><Button variant="secondary" onClick={() => void chat.refreshConvs()}>{t("guidance.retry")}</Button></div>
              : <ConversationList conversations={chat.convs} selectedId={chat.selectedId} onSelect={chat.select} canStart={isSurvivor} onNew={() => setStarting(true)} />}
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
            <div className="grid h-full place-items-center bg-background p-5">
              <div className="max-w-sm border-l-2 border-brand pl-4">
                <h2 className="font-semibold">{t("chat.select")}</h2>
                <p className="mt-1 text-sm leading-6 text-muted">{t("chat.selectNote")}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {isSurvivor && <StartChatDialog open={starting} onClose={() => setStarting(false)} onStart={chat.actions.start} />}
      <TranslationConsentDialog tr={tr} />
    </div>
  );
}
