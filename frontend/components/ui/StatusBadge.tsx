const tone = {
  neutral: "bg-surface-subtle text-ink",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
} as const;

export function StatusBadge({ tone: t = "neutral", children }: { tone?: keyof typeof tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tone[t]}`}>{children}</span>;
}
