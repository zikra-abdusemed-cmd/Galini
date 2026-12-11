"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { locale, useI18n, type Key } from "@/lib/i18n";
import { ActivityList, Heading, LoadState, panelClass, roleKey, statuses, categories, useAdminData, verificationKey, type Activity } from "@/features/admin/shared";

interface Overview {
  users_by_role: Record<string, number>;
  pending_professional_applications: number;
  approved_professionals: number;
  consultations: { category: string; status: string; count: number }[];
  providers_by_verification: Record<string, number>;
  recent_activity: Activity[];
}

export default function AdminOverview() {
  const { t, lang } = useI18n();
  const result = useAdminData<Overview>("/admin/overview");
  const stats = result.data;
  const number = new Intl.NumberFormat(locale(lang));
  const total = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);
  return <>
    <Heading>{t("admin.title")}</Heading>
    <LoadState {...result} retry={result.refresh} />
    {stats && <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {([
          ["/admin/users", "admin.users", total(stats.users_by_role)],
          ["/admin/professional-applications", "admin.pending", stats.pending_professional_applications],
          ["/admin/users", "admin.approved", stats.approved_professionals],
          ["/admin/providers", "admin.verifiedProviders", stats.providers_by_verification.DIRECTLY_VERIFIED ?? 0],
        ] as const).map(([path, label, value]) => <Link key={label} href={path} className={`${panelClass} product-interactive flex flex-col justify-between gap-4`}>
          <div className="flex items-start justify-between gap-2 text-sm text-muted">{t(label)}<ArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-pink-700" /></div>
          <p className="font-display text-4xl tabular-nums text-pink-700">{number.format(value)}</p>
        </Link>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={panelClass}>
          <h2 className="mb-3 text-lg font-semibold">{t("admin.usersByRole")}</h2>
          <dl className="divide-y divide-line">
            {Object.entries(stats.users_by_role).sort().map(([role, count]) => <div key={role} className="flex justify-between gap-3 py-2 text-sm">
              <dt>{t(roleKey(role))}</dt><dd className="tabular-nums">{number.format(count)}</dd>
            </div>)}
          </dl>
        </section>
        <section className={panelClass}>
          <h2 className="mb-3 text-lg font-semibold">{t("admin.providers")}</h2>
          <dl className="divide-y divide-line">
            {Object.entries(stats.providers_by_verification).sort().map(([status, count]) => <div key={status} className="flex justify-between gap-3 py-2 text-sm">
              <dt>{t(verificationKey(status))}</dt><dd className="tabular-nums">{number.format(count)}</dd>
            </div>)}
          </dl>
        </section>
        <section className={panelClass}>
          <h2 className="mb-3 text-lg font-semibold">{t("admin.consultations")}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr><th scope="col" className="py-2 text-start">{t("admin.status")}</th>
                {categories.map((category) => <th scope="col" key={category} className="px-2 py-2 text-end">{t(`role.${category}`)}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-line">
                {statuses.map((status) => <tr key={status}><th scope="row" className="py-2 text-start font-normal">{t(`admin.${status}` as Key)}</th>
                  {categories.map((category) => <td key={category} className="px-2 py-2 text-end tabular-nums">
                    {number.format(stats.consultations.find((row) => row.category === category && row.status === status)?.count ?? 0)}
                  </td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
        </section>
        <section className={panelClass}>
          <h2 className="text-lg font-semibold">{t("admin.activity")}</h2>
          <ActivityList entries={stats.recent_activity} />
          <Link className="inline-flex min-h-11 items-center text-sm text-pink-700 underline" href="/admin/activity">{t("admin.viewActivity")}</Link>
        </section>
      </div>
    </>}
  </>;
}
