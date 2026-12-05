import type { ReactNode } from "react";

export function SectionHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-4">
      <h2 className="font-display text-2xl text-text">{title}</h2>
      {description ? <p className="mt-1 text-sm leading-6 text-muted">{description}</p> : null}
    </div>
  );
}

export function FeatureLayout({
  sidebar,
  children,
}: {
  sidebar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={sidebar ? "grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]" : undefined}>
      <div>{children}</div>
      {sidebar ? <aside className="space-y-4">{sidebar}</aside> : null}
    </div>
  );
}

/** The one page frame for routed pages: consistent gutters, top spacing and measure at every breakpoint. */
export function PageContainer({ width = "wide", children }: { width?: "wide" | "narrow"; children: ReactNode }) {
  return (
    <div className={`mx-auto w-full px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10 ${width === "wide" ? "max-w-6xl" : "max-w-3xl"}`}>
      {children}
    </div>
  );
}
