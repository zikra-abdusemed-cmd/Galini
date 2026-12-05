"use client";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { useI18n, type Key } from "@/lib/i18n";
import type { Conversation } from "@/types/chat";
import { Avatar } from "./Avatar";
import { listTime } from "./labels";

export function ConversationList({
  conversations, selectedId, onSelect, canStart, onNew,
}: {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  canStart: boolean;
  onNew: () => void;
}) {
  const { t, lang } = useI18n();
  if (conversations.length === 0) {
    return (
      <div className="px-4 py-5">
        <p className="font-medium">{t("chat.empty.title")}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">{canStart ? t("chat.empty.survivor") : t("chat.empty.pro")}</p>
        {canStart && (
          <Button onClick={onNew} variant="secondary" className="mt-3">
            {t("chat.start")}
          </Button>
        )}
      </div>
    );
  }
  return (
    <ul aria-label={t("chat.conversations")} className="divide-y divide-line">
      {conversations.map((c) => {
        const active = c.id === selectedId;
        return (
          <li key={c.id}>
            <button
              onClick={() => onSelect(c.id)}
              aria-current={active ? "true" : undefined}
              className={`flex w-full items-center gap-3 border-l-2 px-3 py-3 text-left focus-visible:outline-offset-[-2px] ${active ? "border-brand bg-brand-soft" : "border-transparent hover:bg-surface-subtle"}`}
            >
              <Avatar alias={c.counterpart.alias} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium">{c.counterpart.alias}</span>
                  <span className="shrink-0 text-xs text-muted">{listTime(c.last_activity_at, lang)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  {/* Deliberately a status line, never a message preview: nothing sensitive in list views. */}
                  <span className="truncate text-sm text-muted">
                    {t(`role.${c.counterpart.role}` as Key)} · {t(`chat.status.${c.status}` as Key)}
                  </span>
                  {c.unread_count > 0 && (
                    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-pink-600 px-1.5 text-xs font-semibold text-white">
                      <span aria-hidden="true">{c.unread_count}</span>
                      <span className="sr-only">{t("chat.unread", { n: c.unread_count })}</span>
                    </span>
                  )}
                </span>
                {c.counterpart.is_demo && <span className="mt-1 inline-block"><StatusBadge tone="warning">{t("common.demo")}</StatusBadge></span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
