"use client";

import { useEffect, useState, type RefObject } from "react";

export const landingSections = ["tools", "awareness", "privacy", "learning"] as const;

export function useLandingNavigation(root: RefObject<HTMLDivElement | null>) {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const page = root.current;
    const header = page?.querySelector("header");
    if (!page || !header) return;
    const sections = landingSections.map((id) => document.getElementById(id));
    let frame = 0;
    let offset = 0;
    let scrolled = false;
    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    const entries = page.querySelectorAll("[data-entry-trace]");
    const stage = page.querySelector(".gp-display");
    const reading = page.querySelector<HTMLElement>("[data-privacy-reading]");
    const digital = reading?.querySelector<HTMLElement>("#digital-safety");
    const reveal = typeof IntersectionObserver === "undefined" ? undefined : new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || (target.hasAttribute("data-entry-trace") && intersectionRatio < 0.15)) continue;
        target.setAttribute("data-entered", "");
        reveal?.unobserve(target);
      }
    }, { threshold: 0.15 });
    entries.forEach((entry) => reveal?.observe(entry));
    if (stage) reveal?.observe(stage);
    function measure() {
      const top = Number.parseFloat(getComputedStyle(header!).top) || 0;
      const height = header!.offsetHeight;
      const nextOffset = Math.ceil(height + top + 12);
      if (nextOffset !== offset) {
        offset = nextOffset;
        page!.style.setProperty("--header-height", `${height}px`);
        page!.style.setProperty("--anchor-offset", `${offset}px`);
      }
    }
    function update() {
      frame = 0;
      const nextScrolled = window.scrollY > 24;
      if (scrolled !== nextScrolled) {
        scrolled = nextScrolled;
        page!.toggleAttribute("data-scrolled", scrolled);
      }
      const drift = motion.matches ? Math.min(200, Math.max(0, window.scrollY)) * 0.08 : 0;
      page!.style.setProperty("--meadow-drift", `${drift}px`);
      if (reading && digital) {
        const readingLine = Math.max(offset + 24, window.innerHeight * 0.48);
        const atDigital = digital.getBoundingClientRect().top <= readingLine;
        reading.style.setProperty("--marker-y", atDigital ? `${digital.offsetTop}px` : "0px");
      }
      let current: string | undefined;
      for (const section of sections) {
        if (section && section.getBoundingClientRect().top <= offset + 16) current = section.id;
      }
      setActive(current);
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(update); }
    function resize() { measure(); schedule(); }
    measure();
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    motion.addEventListener("change", schedule);
    window.addEventListener("resize", resize);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(resize);
    observer?.observe(header);
    if (reading) observer?.observe(reading);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
      observer?.disconnect();
      reveal?.disconnect();
      motion.removeEventListener("change", schedule);
      page.style.removeProperty("--meadow-drift");
      reading?.style.removeProperty("--marker-y");
      cancelAnimationFrame(frame);
      page.removeAttribute("data-scrolled");
      page.style.removeProperty("--anchor-offset");
      page.style.removeProperty("--header-height");
    };
  }, [root]);
  return active;
}
