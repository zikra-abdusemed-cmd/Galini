const tone = {
  neutral: "bg-beige-100 text-ink",
  success: "bg-pink-50 text-success border border-line",
  warning: "bg-beige-100 text-warning",
} as const;

export function StatusBadge({ tone: t = "neutral", children }: { tone?: keyof typeof tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tone[t]}`}>{children}</span>;
}
