"use client";
import type { ButtonHTMLAttributes } from "react";
import { useI18n } from "@/lib/i18n";

type Variant = "primary" | "secondary" | "quiet" | "danger";

const styles: Record<Variant, string> = {
  primary: "bg-brand text-on-action enabled:hover:bg-brand-hover enabled:active:bg-brand-active",
  secondary: "border border-control bg-surface text-ink enabled:hover:bg-surface-subtle enabled:active:bg-brand-soft",
  quiet: "bg-transparent text-brand enabled:hover:bg-brand-soft enabled:active:bg-brand-soft",
  danger: "bg-danger text-on-action enabled:hover:bg-danger-hover enabled:active:bg-danger-active",
};

export function Button({
  variant = "primary",
  loading = false,
  className = "",
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  const { t } = useI18n();
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-control items-center justify-center gap-2 rounded-control px-4 py-2 text-center text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:border-line disabled:bg-disabled disabled:text-disabled-ink ${styles[variant]} ${className}`}
    >
      {loading ? t("common.wait") : children}
    </button>
  );
}
