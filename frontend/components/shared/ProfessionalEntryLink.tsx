"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth/AuthContext";
import { roleHome } from "@/lib/auth/roles";
import { useI18n, type Key } from "@/lib/i18n";
import type { Role } from "@/types/chat";

const PRO_ROLES: Role[] = ["lawyer", "psychologist", "counselor", "therapist"];

/** Role-aware "Become a professional" destination:
 * guest -> login with a safe return to the application,
 * survivor -> application form, verified professional -> own dashboard,
 * admin -> application review queue. */
export function professionalHref(me: { role: Role; verified?: boolean; is_demo?: boolean } | null | undefined, status: string): string {
  if (status === "signedOut" || status === "loading" || !me) return "/login?next=%2Fprofessional-application";
  if (me.role === "admin") return "/admin/professional-applications";
  if (me.role === "therapist" && me.verified) return "/support/chat";
  if (PRO_ROLES.includes(me.role) && me.verified) return roleHome(me.role);
  return "/professional-application";
}

export function ProfessionalEntryLink({ className, labelKey = "nav.becomeProfessional" }: { className?: string; labelKey?: Key }) {
  const { me, status } = useAuth();
  const { t } = useI18n();
  return <Link href={professionalHref(me, status)} className={className}>{t(labelKey)}</Link>;
}
