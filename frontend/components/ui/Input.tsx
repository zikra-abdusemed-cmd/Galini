"use client";

import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/i18n";
import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

const fieldClass =
  "w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-text outline-none transition-colors duration-200 placeholder:text-muted focus:border-pink-400";

export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-sm font-medium text-text">
      {children}
    </label>
  );
}

export function Input({ className, onInvalid, onInput, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useI18n();
  return (
    <input
      className={cn(fieldClass, className)}
      {...props}
      onInvalid={(event) => {
        const input = event.currentTarget;
        const { valueMissing, typeMismatch, tooShort } = input.validity;
        input.setCustomValidity(t(valueMissing ? "ui.required"
          : typeMismatch && input.type === "email" ? "auth.invalidEmail"
          : tooShort && input.type === "password" && input.minLength === 10 ? "auth.passwordShort" : "ui.invalid"));
        onInvalid?.(event);
      }}
      onInput={(event) => {
        event.currentTarget.setCustomValidity("");
        onInput?.(event);
      }}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, "min-h-32", className)} {...props} />;
}

export function FileInput({ className, fileName, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { fileName?: string }) {
  const { t } = useI18n();
  const descriptionId = useId();
  return (
    <span className={cn("relative flex min-h-11 min-w-0 flex-wrap items-center gap-2 rounded-xl border border-border px-3 py-2 focus-within:outline focus-within:outline-2 focus-within:outline-pink-600", className)}>
      <input {...props} type="file" aria-describedby={descriptionId} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed" />
      <span aria-hidden="true" className="rounded-full bg-pink-50 px-3 py-1 text-sm font-medium text-pink-700">{t("ui.chooseFile")}</span>
      <span id={descriptionId} className="min-w-0 break-all text-sm text-muted">{fileName || t("ui.noFile")}</span>
    </span>
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(fieldClass, className)} {...props} />;
}

export function Checkbox({
  label,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm text-text">
      <input
        id={id}
        type="checkbox"
        className="mt-1 h-4 w-4 rounded border-border text-pink-600"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
