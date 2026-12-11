"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { useI18n } from "@/lib/i18n";

const sections = [
  ["/admin", "admin.overview"], ["/admin/users", "admin.users"],
  ["/admin/professional-applications", "professional.review"], ["/admin/consultations", "admin.consultations"],
  ["/admin/providers", "admin.providers"], ["/admin/activity", "admin.activity"],
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { me } = useAuth();
  const { t } = useI18n();
  const path = usePathname();
  if (me?.role !== "admin" || me.is_demo) return <p className="p-6">{t("professional.denied")}</p>;
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-7 sm:py-7">
      <nav aria-label={t("admin.title")} className="mb-6 flex flex-wrap gap-1 border-b border-line pb-3">
        {sections.map(([href, label]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm ${path === href
              ? "bg-pink-100 font-semibold text-pink-700" : "text-muted hover:bg-pink-50 hover:text-ink"}`}>
            {t(label)}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
