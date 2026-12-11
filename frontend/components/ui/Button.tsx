"use client";
import type { ButtonHTMLAttributes } from "react";
import { useI18n } from "@/lib/i18n";

type Variant = "primary" | "secondary" | "quiet" | "danger";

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
      data-variant={variant}
      className={`product-action inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold ${className}`}
    >
      {loading ? t("common.wait") : children}
    </button>
  );
}
