"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { api, ApiError } from "@/lib/api/client";
import { locale, useI18n, type Key } from "@/lib/i18n";

export const roles = ["admin", "survivor", "lawyer", "psychologist", "counselor", "therapist"] as const;
export const categories = ["lawyer", "psychologist", "counselor"] as const;
export const statuses = ["submitted", "assigned", "accepted", "declined", "in_progress", "completed", "cancelled", "reassignment_required"] as const;
export const verifications = ["SOURCE_CHECKED", "DIRECTLY_VERIFIED", "PENDING_VERIFICATION", "INACTIVE"] as const;
export const sessionStates = ["active", "locked", "signed_out"] as const;
export const PAGE_SIZE = 25;
export const fieldClass = "min-h-11 min-w-0 rounded-lg border border-line bg-surface p-2";
export const panelClass = "min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5";
export type Page<T> = { items: T[]; has_more: boolean };
export type Activity = { id: number; at: string; action: string };

export function useAdminData<T>(path: string | null) {
  const [state, setState] = useState<{ path: string; data?: T; error?: Key }>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!path) return;
    let current = true;
    setState(undefined);
    api<T>("GET", path).then((data) => {
      if (current) setState({ path, data });
    }).catch((cause) => {
      if (current) setState({ path, error: adminError(cause) });
    });
    return () => { current = false; };
  }, [path, revision]);
  const matched = state?.path === path ? state : undefined;
  return { data: matched?.data, error: matched?.error, loading: !!path && !matched,
    refresh: () => { setState(undefined); setRevision((value) => value + 1); } };
}

export function adminError(cause: unknown): Key {
  if (cause instanceof ApiError) {
    if (cause.status === 401) return "professional.signInAgain";
    if (cause.code === "ADMIN_REQUIRED") return "professional.denied";
    if (cause.status === 409) return "admin.conflict";
    if (cause.status === 422) return "professional.invalid";
  }
  return "err.generic";
}

export function roleKey(value: string): Key {
  return roles.some((role) => role === value) ? (`role.${value}` as Key) : "admin.unknown";
}

export function verificationKey(value: string): Key {
  return verifications.some((status) => status === value) ? (`admin.${value}` as Key) : "admin.unknown";
}

export function Heading({ children }: { children: React.ReactNode }) {
  return <h1 className="mb-5 font-display text-3xl font-semibold text-ink">{children}</h1>;
}

export function Filter({ label, value, onChange, options, all = true }: {
  label: Key; value: string; onChange: (value: string) => void; options: readonly (readonly [string, Key])[]; all?: boolean;
}) {
  const { t } = useI18n();
  return <label className="grid min-w-0 gap-1 text-sm font-medium">
    {t(label)}
    <select value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
      {all && <option value="">{t("admin.all")}</option>}
      {options.map(([option, key]) => <option key={option} value={option}>{t(key)}</option>)}
    </select>
  </label>;
}

export function LoadState({ loading, error, empty, retry }: { loading: boolean; error?: Key; empty?: boolean; retry: () => void }) {
  const { t } = useI18n();
  if (loading) return <p role="status" className="py-4 text-muted">{t("common.loading")}</p>;
  if (error) return <InlineNotice tone="danger" role="alert"><p>{t(error)}</p>
    <Button className="mt-2" variant="secondary" onClick={retry}>{t("admin.retry")}</Button></InlineNotice>;
  if (empty) return <p role="status" className="py-4 text-muted">{t("professional.empty")}</p>;
  return null;
}

export function PageNav({ offset, more, onChange }: { offset: number; more: boolean; onChange: (offset: number) => void }) {
  const { t } = useI18n();
  if (!offset && !more) return null;
  return <div className="mt-4 flex flex-wrap gap-2">
    <Button variant="secondary" disabled={!offset} onClick={() => onChange(offset - PAGE_SIZE)}>{t("professional.previous")}</Button>
    <Button variant="secondary" disabled={!more} onClick={() => onChange(offset + PAGE_SIZE)}>{t("professional.next")}</Button>
  </div>;
}

const activityKeys: Record<string, Key> = {
  "professional_application.approved": "admin.applicationApproved",
  "professional_application.rejected": "admin.applicationRejected",
  "consultation.assigned": "admin.consultationAssigned",
  "consultation.reassigned": "admin.consultationReassigned",
  "support.provider_added": "admin.providerAdded",
  "support.provider_updated": "admin.providerUpdated",
};

export function ActivityList({ entries }: { entries: Activity[] }) {
  const { t, lang } = useI18n();
  if (!entries.length) return <p className="py-2 text-sm text-muted">{t("professional.empty")}</p>;
  return <ul className="divide-y divide-line">
    {entries.map((entry) => <li key={entry.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3 text-sm">
      <span>{t(activityKeys[entry.action] ?? "admin.unknown")}</span>
      <time className="text-muted" dateTime={entry.at}>{new Date(entry.at).toLocaleString(locale(lang))}</time>
    </li>)}
  </ul>;
}
