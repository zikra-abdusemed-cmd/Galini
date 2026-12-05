const tone = {
  info: "border-brand-line bg-brand-soft text-ink",
  warning: "border-line bg-warning-soft text-warning",
  danger: "border-line bg-danger-soft text-danger",
} as const;

export function InlineNotice({ tone: t = "info", children, role }: { tone?: keyof typeof tone; children: React.ReactNode; role?: "alert" | "status" }) {
  return (
    <div role={role} className={`rounded-control border px-4 py-3 text-sm leading-relaxed ${tone[t]}`}>
      {children}
    </div>
  );
}
