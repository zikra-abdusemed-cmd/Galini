const tone = {
  info: "border-beige-300 bg-beige-50 text-ink",
  warning: "border-beige-300 bg-beige-100 text-ink",
  danger: "border-danger bg-pink-50 text-danger",
} as const;

export function InlineNotice({ tone: t = "info", children, role }: { tone?: keyof typeof tone; children: React.ReactNode; role?: "alert" | "status" }) {
  return (
    <div role={role} className={`rounded-xl border px-3 py-2 text-sm leading-relaxed ${tone[t]}`}>
      {children}
    </div>
  );
}
