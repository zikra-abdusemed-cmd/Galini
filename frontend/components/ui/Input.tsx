import { cn } from "@/lib/cn";
import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const fieldClass =
  "min-h-control w-full min-w-0 rounded-control border border-control bg-surface px-3 py-2 text-base text-ink transition-colors placeholder:text-muted hover:enabled:border-brand focus:border-brand disabled:cursor-not-allowed disabled:border-line disabled:bg-disabled disabled:text-disabled-ink aria-[invalid=true]:border-danger";

export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-ink">
      {children}
    </label>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, "min-h-32", className)} {...props} />;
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
    <label htmlFor={id} className="flex min-h-control cursor-pointer items-start gap-3 py-2 text-sm leading-6 text-ink has-[:disabled]:cursor-not-allowed has-[:disabled]:text-disabled-ink">
      <input
        id={id}
        type="checkbox"
        className="mt-1 h-4 w-4 shrink-0 accent-brand"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
