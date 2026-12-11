import type { ReactNode } from "react";

export function DashboardHeader({ title, context, description }: {
  title: ReactNode; context?: string; description?: string;
}) {
  return (
    <header className="dashboard-heading">
      <div>
        {context && <p className="mb-2 text-sm font-semibold text-pink-700">{context}</p>}
        <h1 className="product-title font-display">{title}</h1>
        {description && <p className="product-intro mt-2 text-sm text-muted">{description}</p>}
      </div>
    </header>
  );
}
