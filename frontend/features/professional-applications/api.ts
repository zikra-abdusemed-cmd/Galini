import { api, ApiError } from "@/lib/api/client";
import type { Key } from "@/lib/i18n";

export const ownPath = "/professional-applications";
export const adminPath = "/admin/professional-applications";
export const roles = ["lawyer", "psychologist", "counselor"] as const;
export const states = ["pending", "approved", "rejected", "withdrawn"] as const;
export type ApplicationRole = typeof roles[number];
export type ApplicationStatus = typeof states[number];

export interface Application {
  id: string;
  requested_role: ApplicationRole;
  status: ApplicationStatus;
  created_at: string;
  resolved_at: string | null;
}

export interface ApplicationDetail extends Application {
  applicant: { id: string; alias: string; email: string | null } | null;
  credential_summary: string;
  review_reason: string | null;
}

export function applicationError(error: unknown): Key {
  if (error instanceof ApiError) {
    if (error.status === 401) return "professional.signInAgain";
    if (error.status === 403 && error.code !== "CSRF_REJECTED") return "professional.denied";
    if (error.code === "APPLICATION_PENDING") return "professional.duplicate";
    if (error.code === "APPLICATION_RESOLVED") return "professional.resolved";
    if (error.code === "APPLICANT_INELIGIBLE") return "professional.ineligible";
    if (error.status === 422) return "professional.invalid";
  }
  return "err.generic";
}

export const applications = {
  mine: () => api<Application | null>("GET", `${ownPath}/me`),
  submit: (requested_role: ApplicationRole, credential_summary: string) =>
    api<Application>("POST", ownPath, { requested_role, credential_summary }),
  withdraw: () => api<Application | null>("DELETE", `${ownPath}/me`),
  list: (status: ApplicationStatus, offset: number) =>
    api<{ items: Application[]; has_more: boolean }>("GET", `${adminPath}?status=${status}&offset=${offset}`),
  detail: (id: string) => api<ApplicationDetail>("GET", `${adminPath}/${encodeURIComponent(id)}`),
  decide: (id: string, approve: boolean, reason: string) =>
    api<Application>("POST", `${adminPath}/${encodeURIComponent(id)}/${approve ? "approve" : "reject"}`,
      approve ? { credentials_verified: true, reason: reason || null } : { reason }),
};
