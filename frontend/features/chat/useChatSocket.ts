"use client";
import { useCallback, useEffect, useRef } from "react";
import type { ServerEvent } from "@/types/chat";

function websocketUrl(): string {
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  if (typeof window !== "undefined") {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${window.location.host}/api/v1/chat/ws`;
  }
  return "ws://127.0.0.1:8000/api/v1/chat/ws";
}

interface Handlers {
  onEvent: (e: ServerEvent) => void;
  /** fired on every (re)connect after the first, so the UI can resync anything missed while offline */
  onReconnect: () => void;
  onUnauthorized: () => void;
  onStatus: (online: boolean) => void;
}

/** Cookie-authenticated WebSocket with backoff reconnect and keepalive. Carries no secrets in the URL. */
export function useChatSocket(enabled: boolean, handlers: Handlers) {
  const h = useRef(handlers);
  h.current = handlers;
  const wsRef = useRef<WebSocket | null>(null);
  const lastTyping = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let attempt = 0;
    let opened = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ping: ReturnType<typeof setInterval> | undefined;

    const connect = () => {
      const url = websocketUrl();
      const ws = new WebSocket(url);
      wsRef.current = ws;
      ws.onopen = () => {
        attempt = 0;
        h.current.onStatus(true);
        if (opened) h.current.onReconnect();
        opened = true;
        ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: "ping" })), 25_000);
      };
      ws.onmessage = (m) => {
        try { h.current.onEvent(JSON.parse(m.data) as ServerEvent); } catch { /* ignore malformed frame */ }
      };
      ws.onclose = (ev) => {
        clearInterval(ping);
        h.current.onStatus(false);
        if (stopped) return;
        // 4401 = signed out, 4423 = locked by Privacy Mode: either way, re-check the session
        if (ev.code === 4401 || ev.code === 4423) { h.current.onUnauthorized(); return; }
        timer = setTimeout(connect, Math.min(1000 * 2 ** attempt++, 15_000));
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(ping);
      wsRef.current?.close();
    };
  }, [enabled]);

  const sendTyping = useCallback((conversationId: string) => {
    const now = Date.now();
    if (now - lastTyping.current < 3000) return; // throttle
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      lastTyping.current = now;
      ws.send(JSON.stringify({ type: "typing", conversation_id: conversationId }));
    }
  }, []);

  return { sendTyping };
}
