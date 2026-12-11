"use client";

import { useEffect, useState, type RefObject } from "react";

export const landingSections = ["awareness", "tools", "privacy", "learning"] as const;

export function useLandingMotion(root: RefObject<HTMLDivElement | null>) {
  const [active, setActive] = useState<string>();

  useEffect(() => {
    const page = root.current;
    if (!page) return;
    const sections = landingSections.map((id) => page.querySelector<HTMLElement>(`#${id}`));
    const header = page.querySelector("header");
    let frame = 0;
    const update = () => {
      frame = 0;
      const readingLine = Math.max(100, (header?.offsetHeight ?? 0) + 48);
      let current: string | undefined;
      for (const section of sections) {
        if (section && section.getBoundingClientRect().top <= readingLine) current = section.id;
      }
      setActive(current);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule);
    resize?.observe(page);

    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    const seen = new WeakSet<Element>();
    let stop: (() => void) | undefined;
    let revision = 0;
    const syncMotion = async () => {
      const request = ++revision;
      stop?.();
      stop = undefined;
      if (!motion.matches || typeof IntersectionObserver === "undefined") return;
      // Load only on this page and only when the visitor allows motion.
      const { gsap } = await import("gsap");
      if (request !== revision || !motion.matches) return;

      const context = gsap.context(() => {}, page);
      const reveal = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const target = entry.target;
          reveal.unobserve(target);
          if (seen.has(target) || target.contains(document.activeElement)) continue;
          seen.add(target);
          context.add(() => {
            const children = target.querySelectorAll(":scope > [data-reveal-item]");
            gsap.fromTo(children.length ? [...children] : target,
              { y: 12, opacity: 0.72 },
              { y: 0, opacity: 1, duration: 0.58, ease: "power2.out", stagger: { each: 0.055, amount: 0.24 }, clearProps: "transform,opacity" });
          });
        }
      }, { rootMargin: "0px 0px -26px" });
      page.querySelectorAll("[data-reveal]").forEach((node) => {
        if (!seen.has(node)) reveal.observe(node);
      });
      stop = () => { reveal.disconnect(); context.revert(); };
    };
    const refresh = () => { void syncMotion().catch(() => { /* CSS and visible content remain as fallback. */ }); };
    refresh();
    motion.addEventListener("change", refresh);
    return () => {
      revision++;
      stop?.();
      motion.removeEventListener("change", refresh);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      resize?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [root]);

  return active;
}
