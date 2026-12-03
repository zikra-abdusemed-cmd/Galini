"use client";

import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "quiet" | "danger";

const styles: Record<Variant, string> = {
  primary:
    "bg-pink-600 text-white hover:bg-[#934863] disabled:bg-pink-200 disabled:text-white",
  secondary:
    "bg-pink-50 text-pink-600 border border-pink-200 hover:bg-pink-100",
  quiet: "bg-transparent text-text hover:bg-beige-50",
  danger: "bg-danger text-white hover:bg-[#8c3540]",
};

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors duration-200 disabled:cursor-not-allowed",
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}
