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
    window.addEventListener("resize", resize);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(resize);
    observer?.observe(header);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
      observer?.disconnect();
      cancelAnimationFrame(frame);
      page.removeAttribute("data-scrolled");
      page.style.removeProperty("--anchor-offset");
      page.style.removeProperty("--header-height");
    };
  }, [root]);
  return active;
}
