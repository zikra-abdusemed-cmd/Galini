"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { landingCopy } from "@/lib/landing/copy";

export function EmpowermentPathway({ inPlan = false }: { inPlan?: boolean }) {
  const { lang } = useI18n();
  const c = landingCopy[lang];
  return (
    <details className="rounded-card border border-line bg-surface px-5 py-2">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-pink-700">{c.pathway}</summary>
      <p className="mb-3 text-sm text-muted">{c.pathwayIntro}</p>
      {inPlan && lang !== "en" && <p className="mb-3 text-sm text-muted">{c.review}</p>}
      <ul className="mb-4 grid gap-2">
        {[c.step1, c.step2, c.step3, c.step4, c.step5].map((step) => (
          <li key={step} className="border-t border-line">
            <label className="flex min-h-11 cursor-pointer items-start gap-3 py-3 text-sm">
              <input type="checkbox" autoComplete="off" className="mt-0.5 size-4 shrink-0 accent-pink-700" />
              <span>{step}</span>
            </label>
          </li>
        ))}
      </ul>
      <Link href={inPlan ? "/#learning" : "#learning"} className="inline-flex min-h-11 items-center text-sm font-semibold text-pink-700 underline underline-offset-4">{c.learningTitle}</Link>
    </details>
  );
}
