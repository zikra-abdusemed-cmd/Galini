"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { chatApi } from "@/lib/api/chat";
import { useAuth } from "@/lib/auth/AuthContext";
import { errorText, useI18n } from "@/lib/i18n";
import { ApiError } from "@/lib/api/client";
import type { ChatMessage, Conversation, ServerEvent } from "@/types/chat";
import { useChatSocket } from "./useChatSocket";

export interface Thread {
  items: ChatMessage[];
  hasMore: boolean;
  loaded: boolean;
}

const newClientId = () => `c${crypto.randomUUID().replace(/-/g, "")}`;

/** Insert or replace by id, keeping chronological order. */
export function upsert(list: ChatMessage[], msg: ChatMessage): ChatMessage[] {
  const i = list.findIndex((m) => m.id === msg.id);
  if (i >= 0) { const c = list.slice(); c[i] = msg; return c; }
  return [...list, msg].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/**
 * Combine a freshly fetched server page with what is already on screen. Keeps optimistic (unsent)
 * messages and anything newer than the page snapshot (e.g. delivered over WebSocket mid-fetch).
 */
export function mergeServerPage(server: ChatMessage[], existing: ChatMessage[]): ChatMessage[] {
  const newest = server[server.length - 1]?.created_at;
  const ids = new Set(server.map((m) => m.id));
  const extra = existing.filter((m) => !ids.has(m.id) && (m.local || !newest || m.created_at > newest));
  return [...server, ...extra].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** Mark my messages as read up to (and including) a message id. */
export function markMineRead(list: ChatMessage[], upToId: string): ChatMessage[] {
  const idx = list.findIndex((m) => m.id === upToId);
  if (idx < 0) return list;
  return list.map((m, i) => (i <= idx && m.from_me ? { ...m, read: true } : m));
}

export function useChat() {
  const { me, refresh } = useAuth();
  const { t } = useI18n();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [listState, setListState] = useState<"loading" | "ready" | "failed">("loading");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [threads, setThreadsState] = useState<Record<string, Thread>>({});
  // The ref is the source of truth so event handlers always read fresh data. React state updaters
  // run lazily, so values computed inside them must never be relied on outside.
  const threadsRef = useRef<Record<string, Thread>>({});
  const setThreads = useCallback((fn: (t: Record<string, Thread>) => Record<string, Thread>) => {
    threadsRef.current = fn(threadsRef.current);
    setThreadsState(threadsRef.current);
  }, []);
  const [typing, setTyping] = useState<Record<string, number>>({});
  const [online, setOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selectedId;

  const handleError = useCallback((e: unknown) => {
    if (e instanceof ApiError && (e.status === 401 || e.status === 423)) { void refresh(); return; }
    setError(errorText(e, t));
  }, [refresh, t]);

  const refreshConvs = useCallback(async () => {
    try {
      setConvs(await chatApi.conversations());
      setListState("ready");
    } catch (e) {
      setListState((current) => current === "ready" ? current : "failed");
      handleError(e);
    }
  }, [handleError]);

  useEffect(() => { if (me) void refreshConvs(); }, [me, refreshConvs]);

  // ---- threads
  const markReadIfVisible = useCallback(async (convId: string, items: ChatMessage[]) => {
    const last = items[items.length - 1];
    const hasUnread = items.some((m) => !m.from_me && !m.read);
    if (!last || !hasUnread || document.visibilityState !== "visible" || last.local) return;
    try {
      await chatApi.markRead(convId, last.id);
      setThreads((t) => {
        const th = t[convId];
        return th ? { ...t, [convId]: { ...th, items: th.items.map((m) => (m.from_me ? m : { ...m, read: true })) } } : t;
      });
      setConvs((cs) => cs.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c)));
    } catch (e) { handleError(e); }
  }, [handleError]);

  const loadThread = useCallback(async (convId: string) => {
    try {
      const page = await chatApi.messages(convId);
      setThreads((t) => ({
        ...t,
        [convId]: { items: mergeServerPage(page.messages, t[convId]?.items ?? []), hasMore: page.has_more, loaded: true },
      }));
      void markReadIfVisible(convId, threadsRef.current[convId]?.items ?? []);
    } catch (e) { handleError(e); }
  }, [handleError, markReadIfVisible]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    setError(null);
    if (id) void loadThread(id);
  }, [loadThread]);

  const loadOlder = useCallback(async (convId: string) => {
    const th = threads[convId];
    const first = th?.items.find((m) => !m.local);
    if (!th || !first) return;
    try {
      const page = await chatApi.messages(convId, first.id);
      setThreads((t) => {
        const cur = t[convId];
        return cur ? { ...t, [convId]: { ...cur, items: [...page.messages, ...cur.items], hasMore: page.has_more } } : t;
      });
    } catch (e) { handleError(e); }
  }, [threads, handleError]);

  // ---- realtime
  const onEvent = useCallback((e: ServerEvent) => {
    switch (e.type) {
      case "message": {
        const m = e.message;
        setThreads((t) => {
          const th = t[m.conversation_id];
          return th?.loaded ? { ...t, [m.conversation_id]: { ...th, items: upsert(th.items, m) } } : t;
        });
        void refreshConvs();
        if (!m.from_me && selectedRef.current === m.conversation_id) {
          void markReadIfVisible(m.conversation_id, threadsRef.current[m.conversation_id]?.items ?? []);
        }
        break;
      }
      case "conversation":
        void refreshConvs();
        break;
      case "conversation_removed":
        setConvs((cs) => cs.filter((c) => c.id !== e.conversation_id));
        setThreads((t) => { const { [e.conversation_id]: _gone, ...rest } = t; return rest; });
        if (selectedRef.current === e.conversation_id) setSelectedId(null);
        break;
      case "read":
        setThreads((t) => {
          const th = t[e.conversation_id];
          return th ? { ...t, [e.conversation_id]: { ...th, items: markMineRead(th.items, e.up_to_message_id) } } : t;
        });
        break;
      case "typing": {
        const id = e.conversation_id;
        setTyping((t) => ({ ...t, [id]: Date.now() }));
        setTimeout(() => setTyping((t) => {
          if (Date.now() - (t[id] ?? 0) < 3900) return t;
          const { [id]: _x, ...rest } = t; return rest;
        }), 4000);
        break;
      }
    }
  }, [refreshConvs, markReadIfVisible]);

  const { sendTyping } = useChatSocket(!!me, {
    onEvent,
    onReconnect: () => { void refreshConvs(); if (selectedRef.current) void loadThread(selectedRef.current); },
    onUnauthorized: () => { void refresh(); },
    onStatus: setOnline,
  });

  // re-mark as read when the tab becomes visible again
  useEffect(() => {
    const onVis = () => {
      const id = selectedRef.current;
      if (id && document.visibilityState === "visible") void markReadIfVisible(id, threadsRef.current[id]?.items ?? []);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [markReadIfVisible]);

  // ---- actions
  const send = useCallback(async (convId: string, body: string, retryOf?: string) => {
    const clientId = retryOf ?? newClientId();
    const temp: ChatMessage = {
      id: clientId, conversation_id: convId, from_me: true, body,
      created_at: new Date().toISOString(), expires_at: null, read: false, local: "sending",
    };
    setThreads((t) => {
      const th = t[convId] ?? { items: [], hasMore: false, loaded: true };
      return { ...t, [convId]: { ...th, items: upsert(th.items, temp) } };
    });
    try {
      const saved = await chatApi.send(convId, body, clientId); // same client id => safe to retry
      setThreads((t) => {
        const th = t[convId];
        if (!th) return t;
        return { ...t, [convId]: { ...th, items: upsert(th.items.filter((m) => m.id !== clientId), saved) } };
      });
      void refreshConvs();
    } catch (e) {
      setThreads((t) => {
        const th = t[convId];
        return th ? { ...t, [convId]: { ...th, items: th.items.map((m) => (m.id === clientId ? { ...m, local: "failed" as const } : m)) } } : t;
      });
      handleError(e);
    }
  }, [refreshConvs, handleError]);

  const patchConv = useCallback((c: Conversation) => setConvs((cs) => cs.map((x) => (x.id === c.id ? c : x))), []);

  const actions = {
    async start(professionalId: string, consent: boolean, intro: string) {
      const conv = await chatApi.start(professionalId, consent);
      setConvs((cs) => [conv, ...cs.filter((c) => c.id !== conv.id)]);
      select(conv.id);
      if (intro.trim()) await send(conv.id, intro.trim());
    },
    async respond(id: string, action: "accept" | "decline") { patchConv(await chatApi.respond(id, action)); },
    async end(id: string) { patchConv(await chatApi.end(id)); },
    async block(id: string) { patchConv(await chatApi.block(id)); },
    async setTimer(id: string, s: number | null) { patchConv(await chatApi.setTimer(id, s)); },
    async remove(id: string) {
      await chatApi.remove(id);
      setConvs((cs) => cs.filter((c) => c.id !== id));
      setThreads((t) => { const { [id]: _g, ...rest } = t; return rest; });
      setSelectedId(null);
    },
  };

  return {
    me, convs, listState, refreshConvs, selectedId, select, threads, typing, online, error, setError,
    loadOlder, send, sendTyping, actions,
  };
}
