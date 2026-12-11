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
    let scrolled: boolean | undefined;
    const update = () => {
      frame = 0;
      const nextScrolled = window.scrollY > 24;
      if (nextScrolled !== scrolled) {
        scrolled = nextScrolled;
        header?.toggleAttribute("data-scrolled", scrolled);
      }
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
        const entering: Element[] = [];
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          reveal.unobserve(target);
          if (seen.has(target) || target.contains(document.activeElement)) continue;
          seen.add(target);
          entering.push(target);
        }
        if (!entering.length) return;
        context.add(() => gsap.fromTo(entering,
          { y: 9, opacity: 0.92 },
          { y: 0, opacity: 1, duration: 0.5, ease: "power2.out", stagger: { each: 0.045, amount: 0.15 }, clearProps: "transform,opacity" }));
      }, { rootMargin: "0px 0px -20px" });
      page.querySelectorAll("[data-reveal], [data-reveal-item]").forEach((node) => {
        if (!seen.has(node) && !node.querySelector(":scope > [data-reveal-item]")) reveal.observe(node);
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
