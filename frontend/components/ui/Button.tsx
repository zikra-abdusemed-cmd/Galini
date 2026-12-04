"use client";
import type { ButtonHTMLAttributes } from "react";
import { useI18n } from "@/lib/i18n";

type Variant = "primary" | "secondary" | "quiet" | "danger";

const styles: Record<Variant, string> = {
  primary: "bg-pink-600 text-white hover:bg-pink-700 disabled:bg-pink-400",
  secondary: "bg-surface text-ink border border-line hover:bg-pink-50 disabled:text-muted",
  quiet: "bg-transparent text-pink-600 hover:bg-pink-50 disabled:text-muted",
  danger: "bg-danger text-white hover:opacity-90 disabled:opacity-50",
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
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    >
      {loading ? t("common.wait") : children}
    </button>
  );
}
