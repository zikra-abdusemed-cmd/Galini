"use client";

import { useEffect, useRef, type ReactNode } from "react";

let observer: IntersectionObserver | undefined;
const waiting = new Set<Element>();
const offscreen = new WeakSet<Element>();

function stop(node: Element) {
  observer?.unobserve(node);
  waiting.delete(node);
  offscreen.delete(node);
  if (!waiting.size) {
    observer?.disconnect();
    observer = undefined;
  }
}

export function ResourceReveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!node || typeof IntersectionObserver === "undefined" || motion.matches || location.hash || navigation?.type === "back_forward") return;

    observer ??= new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const target = entry.target as HTMLElement;
        if (!entry.isIntersecting) {
          offscreen.add(target);
        } else {
          if (offscreen.has(target) && !target.contains(document.activeElement) && !location.hash) target.dataset.revealed = "";
          stop(target);
        }
      }
    }, { threshold: .12 });
    waiting.add(node);
    observer.observe(node);
    const cancel = () => { stop(node); delete node.dataset.revealed; };
    motion.addEventListener("change", cancel);
    return () => { motion.removeEventListener("change", cancel); cancel(); };
  }, []);

  return <div ref={ref} className={`product-resource-edge ${className}`}>{children}</div>;
}
