"use client";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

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
    info: "bg-pink-50 text-text",
    success: "bg-[#eef5f1] text-success",
    warning: "bg-[#f8f1e7] text-warning",
    danger: "bg-[#f8ecee] text-danger",
  };
  return (
    <div className={cn("rounded-2xl px-4 py-3 text-sm", tones[tone])} role="status">
      {title ? <p className="mb-1 font-medium">{title}</p> : null}
      <div>{children}</div>
    </div>
  );
}

export function InlineNotice({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger";
}) {
  const tones = {
    neutral: "bg-pink-50 text-pink-600",
    success: "bg-[#eef5f1] text-success",
    warning: "bg-[#f8f1e7] text-warning",
    danger: "bg-[#f8ecee] text-danger",
  };
  return (
    <span className={cn("inline-flex rounded-full px-3 py-1 text-xs font-medium", tones[tone])}>
      {children}
    </span>
  );
}

export function LoadingState({ label }: { label?: string }) {
  const { t } = useI18n();
  label = label ?? t("ui.loading");
  return (
    <div className="product-paper rounded-card border border-dashed border-border p-5 sm:p-8 text-center text-sm text-muted">
      {label}…
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="product-paper rounded-card border border-dashed border-beige-300 p-5 text-center sm:p-8">
      <h2 className="font-display text-xl text-text">{title}</h2>
      <p className="mt-2 text-sm text-muted">{children}</p>
    </div>
  );
}

export function ErrorState({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <Alert tone="danger" title={t("ui.errorTitle")}>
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
    <header className="product-heading max-w-2xl">
      {eyebrow ? <p className="mb-2 text-sm text-pink-600">{eyebrow}</p> : null}
      <h1 className="product-title font-display text-text">{title}</h1>
      {description ? <p className="product-intro mt-2 text-base text-muted">{description}</p> : null}
    </header>
  );
}

export function PrivacyNotice({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <Alert tone="info" title={t("ui.privacyNote")}>
      {children}
    </Alert>
  );
}
