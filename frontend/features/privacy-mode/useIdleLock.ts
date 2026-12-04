"use client";
import { useEffect, useRef } from "react";

/** Calls onIdle once after `minutes` without input. Server-side locking is what actually protects data;
 *  this only decides WHEN to ask for it. Does nothing when minutes is null. */
export function useIdleLock(minutes: number | null, enabled: boolean, onIdle: () => void) {
  const last = useRef(Date.now());
  const cb = useRef(onIdle);
  cb.current = onIdle;

  useEffect(() => {
    if (!enabled || !minutes) return;
    last.current = Date.now();
    const bump = () => { last.current = Date.now(); };
    const events = ["pointerdown", "keydown", "touchstart", "scroll", "wheel"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const timer = setInterval(() => {
      if (Date.now() - last.current >= minutes * 60_000) { last.current = Date.now(); cb.current(); }
    }, 2000);
    return () => { events.forEach((e) => window.removeEventListener(e, bump)); clearInterval(timer); };
  }, [minutes, enabled]);
}
