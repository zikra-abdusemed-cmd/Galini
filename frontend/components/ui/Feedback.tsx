import { cn } from "@/lib/cn";
export { StatusBadge } from "./StatusBadge";

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "success" | "warning" | "danger";
  title?: string;
  children: React.ReactNode;
}) {
  const tones = {
    info: "border-brand-line bg-brand-soft text-ink",
    success: "border-line bg-success-soft text-success",
    warning: "border-line bg-warning-soft text-warning",
    danger: "border-line bg-danger-soft text-danger",
  };
  return (
    <div className={cn("rounded-control border px-4 py-3 text-sm leading-6", tones[tone])} role={tone === "danger" ? "alert" : "status"}>
      {title ? <p className="mb-1 font-medium">{title}</p> : null}
      <div>{children}</div>
    </div>
  );
}

export function InlineNotice({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="rounded-card border border-line bg-surface px-5 py-4 text-sm text-muted">
      {label}…
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-surface px-5 py-4">
      <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-muted">{children}</p>
    </div>
  );
}

export function ErrorState({ children }: { children: React.ReactNode }) {
  return (
    <Alert tone="danger" title="Something went wrong">
      {children}
    </Alert>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <header className="mb-6 max-w-2xl">
      {eyebrow ? <p className="mb-2 text-sm font-semibold text-brand">{eyebrow}</p> : null}
      <h1 className="text-balance font-display text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-3xl">{title}</h1>
      {description ? <p className="mt-3 text-base leading-7 text-muted">{description}</p> : null}
    </header>
  );
}

export function PrivacyNotice({ children }: { children: React.ReactNode }) {
  return (
    <Alert tone="info" title="Privacy note">
      {children}
    </Alert>
  );
}
