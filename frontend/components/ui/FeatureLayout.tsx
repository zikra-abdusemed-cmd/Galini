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
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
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
