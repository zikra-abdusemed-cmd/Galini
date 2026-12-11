"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EmptyState, PageHeader, StatusBadge } from "@/components/ui/Feedback";
import { PageContainer } from "@/components/ui/FeatureLayout";
import { DashboardHeader } from "@/components/ui/DashboardHeader";
import { useAuth } from "@/lib/auth/AuthContext";
import { ApiClientError } from "@/lib/api";
import { addConfidentialNote, getConfidentialNotes, getProfessionalDetail, getProfessionalList, getProfessionalProfile, setConsultationStatus, setProfessionalAvailability, type ConsultationNote, type ConsultationStatus, type CounselorConsultation, type LawyerConsultation, type ProfessionalProfile, type PsychologistConsultation } from "@/lib/api/consultations";
import { useI18n, type Key } from "@/lib/i18n";
import type { Role } from "@/types/chat";

type ProRole = "lawyer" | "psychologist" | "counselor";
type Item = LawyerConsultation | PsychologistConsultation | CounselorConsultation;
const statusKeys: Record<ConsultationStatus, Key> = {
  submitted: "consultation.status.submitted", assigned: "consultation.status.assigned", accepted: "consultation.status.accepted", declined: "consultation.status.declined", scheduled: "consultation.status.scheduled", in_progress: "consultation.status.inProgress", completed: "consultation.status.completed", cancelled: "consultation.status.cancelled", reassignment_required: "consultation.status.reassignment",
};
const tone: Record<ConsultationStatus, "neutral" | "success" | "warning" | "danger"> = {
  submitted: "neutral", assigned: "warning", accepted: "success", declined: "danger", scheduled: "success", in_progress: "warning", completed: "success", cancelled: "neutral", reassignment_required: "warning",
};

export function permitted(role: Role, expected: ProRole) { return role === expected; }
function statusLabel(status: string): Key { return Object.hasOwn(statusKeys, status) ? statusKeys[status as ConsultationStatus] : "dash.statusUnknown"; }
function statusTone(status: string): "neutral" | "success" | "warning" | "danger" { return tone[status as ConsultationStatus] ?? "neutral"; }
function safeDate(value: string | null | undefined, lang: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(date);
}
function topicFor(item: Item, role: ProRole) {
  return role === "lawyer" ? (item as LawyerConsultation).legal_topic : (item as PsychologistConsultation | CounselorConsultation).support_topic;
}

export function ProfessionalDashboard({ role }: { role: ProRole }) {
  const { me } = useAuth();
  const { t, lang } = useI18n();
  const [items, setItems] = useState<Item[]>([]);
  const [profile, setProfile] = useState<ProfessionalProfile | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Item | null>(null);
  const [notes, setNotes] = useState<ConsultationNote[]>([]);
  const [noteText, setNoteText] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<"unavailable" | "error" | "unauthorized" | null>(null);
  const [detailError, setDetailError] = useState(false);
  const [notesUnavailable, setNotesUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    setLoading(true); setLoadError(null);
    const [listResult, profileResult] = await Promise.allSettled([
      getProfessionalList(role), getProfessionalProfile(),
    ]);
    if (listResult.status === "fulfilled") setItems(listResult.value as Item[]);
    else setLoadError(listResult.reason instanceof ApiClientError && listResult.reason.status === 404 ? "unavailable"
      : listResult.reason instanceof ApiClientError && [401, 403].includes(listResult.reason.status) ? "unauthorized" : "error");
    setProfile(profileResult.status === "fulfilled" ? profileResult.value : null);
    setProfileError(profileResult.status === "rejected");
    setLoading(false);
  }, [role]);

  useEffect(() => { if (me && permitted(me.role, role)) void reload(); }, [me, role, reload]);

  async function openConsultation(item: Item) {
    const current = ++requestId.current;
    setSelectedId(item.id); setDetail(null); setNotes([]); setNoteText(""); setDetailError(false); setNotesUnavailable(false);
    try {
      const value = await getProfessionalDetail<typeof role>(item.id) as Item;
      if (current !== requestId.current) return;
      setDetail(value);
      if (value.consent_status === "granted") {
        try { setNotes(await getConfidentialNotes(item.id)); }
        catch { if (current === requestId.current) setNotesUnavailable(true); }
      }
    } catch {
      if (current === requestId.current) setDetailError(true);
    }
  }

  async function updateStatus(status: ConsultationStatus) {
    if (!selectedId || !detail?.allowed_actions?.includes(status)) return;
    setBusy(true);
    try { await setConsultationStatus(selectedId, status, detail.version ?? 1); await reload(); await openConsultation(items.find((item) => item.id === selectedId) ?? detail); }
    catch { setDetailError(true); }
    finally { setBusy(false); }
  }

  async function saveNote(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedId || detail?.consent_status !== "granted" || !noteText.trim()) return;
    setBusy(true);
    try { const note = await addConfidentialNote(selectedId, noteText.trim(), detail.version ?? 1); setNotes((old) => [...old, note]); setNoteText(""); }
    catch { setNotesUnavailable(true); }
    finally { setBusy(false); }
  }
  async function retryNotes() {
    if (!selectedId) return;
    setBusy(true);
    try { setNotes(await getConfidentialNotes(selectedId)); setNotesUnavailable(false); }
    catch { setNotesUnavailable(true); }
    finally { setBusy(false); }
  }

  async function toggleAvailability() {
    if (profile?.active === undefined) return;
    setAvailabilityBusy(true);
    try { setProfile(await setProfessionalAvailability(!profile.active)); }
    catch { setProfileError(true); }
    finally { setAvailabilityBusy(false); }
  }

  if (!me || !permitted(me.role, role)) {
    return <PageContainer><PageHeader eyebrow={t("dash.eyebrow")} title={t(`role.${role}` as Key)} />
      <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm">{t("dash.unauthorized")}</div>
    </PageContainer>;
  }

  const visible = items.filter((item) => !["completed", "cancelled"].includes(item.status));
  const actions = (detail?.allowed_actions ?? []).filter((action): action is ConsultationStatus => Object.hasOwn(statusKeys, action));
  const selected = items.find((item) => item.id === selectedId) ?? null;
  function categoryLabel(item: Item) {
    if (item.category === "lawyer" || item.category === "psychologist" || item.category === "counselor") {
      return t(`role.${item.category}`);
    }
    return item.category || topicFor(item, role) || t("dash.categoryPending");
  }
  return <PageContainer>
    <DashboardHeader context={t("dash.eyebrow")} title={`${t(`role.${role}` as Key)} · ${t("dash.title")}`} description={t("dash.description")} />
    {lang !== "en" && <p lang={lang} className="-mt-5 mb-6 rounded-xl bg-beige-50 p-3 text-sm text-muted">{t("dash.draft")}</p>}
    <section aria-labelledby="dash-overview" className="product-card mb-6">
      <h2 id="dash-overview" className="font-display text-xl font-semibold">{t("dash.overview")}</h2>
      <p className="mt-2 text-sm text-muted">{loading ? t("common.loading") : loadError ? t(loadError === "unavailable" ? "dash.pendingIntegration" : loadError === "unauthorized" ? "dash.unauthorized" : "dash.loadError") : t("dash.assignedCount", { count: visible.length })}</p>
    </section>

    {loading ? <div className="rounded-2xl border border-dashed border-line p-8 text-center" role="status">{t("common.loading")}</div>
      : loadError ? <div className="rounded-2xl border border-pink-200 bg-pink-50 p-5" role="alert"><p>{t(loadError === "unavailable" ? "dash.pendingIntegration" : loadError === "unauthorized" ? "dash.unauthorized" : "dash.loadError")}</p><button className="mt-3 min-h-11 rounded-lg px-3 font-medium underline" onClick={() => void reload()}>{t("dash.retry")}</button></div>
      : visible.length === 0 ? <EmptyState title={t("dash.assigned")}>{t("dash.empty")}</EmptyState>
      : <section aria-labelledby="assigned-title" className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,.9fr)]">
        <div><h2 id="assigned-title" className="mb-3 font-display text-xl font-semibold">{t("dash.assigned")}</h2>
          <ul className="grid gap-3">{visible.map((item) => <li key={item.id}>
            <button type="button" aria-current={selectedId === item.id ? "true" : undefined} onClick={() => void openConsultation(item)} className={`w-full rounded-2xl border p-4 text-left transition-colors hover:border-pink-300 ${selectedId === item.id ? "border-pink-400 bg-pink-50" : "product-paper border-line"}`}>
              <span className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{item.reference || t("dash.consultation")}</span><StatusBadge tone={statusTone(item.status)}>{t(statusLabel(item.status))}</StatusBadge></span>
              <span className="mt-2 block text-sm text-muted">{categoryLabel(item)}</span>
              {safeDate(item.submitted_at, lang) && <span className="mt-1 block text-xs text-muted">{t("dash.submitted")}: {safeDate(item.submitted_at, lang)}</span>}
            </button>
          </li>)}</ul>
        </div>
        <div className="product-card" aria-live="polite">
          {!selected ? <p className="text-sm text-muted">{t("dash.selectConsultation")}</p> : <>
            <h2 className="font-display text-xl font-semibold">{selected.reference || t("dash.consultation")}</h2>
            <StatusBadge tone={statusTone(selected.status)}>{t(statusLabel(selected.status))}</StatusBadge>
            {detailError ? <div className="mt-4" role="alert"><p className="text-sm text-danger">{t("dash.detailUnavailable")}</p><button type="button" className="mt-2 min-h-11 px-2 underline" onClick={() => selected && void openConsultation(selected)}>{t("dash.retry")}</button></div> : detail ? <>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="font-medium">{t("dash.category")}</dt><dd className="text-muted">{categoryLabel(detail)}</dd></div>
                {detail.submitted_at && <div><dt className="font-medium">{t("dash.submitted")}</dt><dd className="text-muted">{safeDate(detail.submitted_at, lang) ?? t("dash.dateUnavailable")}</dd></div>}
                {detail.consent_status && <div><dt className="font-medium">{t("dash.consent")}</dt><dd className="text-muted">{t(Object.hasOwn({ granted: true, denied: true, withdrawn: true, pending: true }, detail.consent_status) ? `dash.consent.${detail.consent_status}` as Key : "dash.statusUnknown")}</dd></div>}
                {detail.consent_status === "granted" && detail.survivor_alias && <div><dt className="font-medium">{t("dash.personAlias")}</dt><dd className="text-muted">{detail.survivor_alias}</dd></div>}
                {detail.consent_status === "granted" && detail.survivor_description && <div><dt className="font-medium">{t("dash.authorizedDetails")}</dt><dd className="whitespace-pre-wrap text-muted">{detail.survivor_description}</dd></div>}
                {detail.consent_status === "granted" && detail.contact_preference && <div><dt className="font-medium">{t("dash.contactPreference")}</dt><dd className="text-muted">{detail.contact_preference}</dd></div>}
                {detail.appointment?.starts_at && <div><dt className="font-medium">{t("dash.appointment")}</dt><dd className="text-muted">{safeDate(detail.appointment.starts_at, lang) ?? t("dash.dateUnavailable")}{detail.appointment.timezone ? ` · ${detail.appointment.timezone}` : ""}</dd></div>}
              </dl>
              {detail.consent_status !== "granted" && <p className="mt-4 rounded-xl bg-beige-50 p-3 text-sm text-muted">{t("dash.consentBoundary")}</p>}
              {["assigned", "accepted", "in_progress"].includes(detail.status) && detail.consent_status === "granted" && <Link href={`/support/chat?consultation=${encodeURIComponent(detail.id)}`} className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-pink-300 px-4 text-sm font-medium text-pink-800 hover:bg-pink-50">{t("dash.openChat")}</Link>}
              {!!actions.length && <div className="mt-4"><label htmlFor="consultation-status" className="block text-sm font-medium">{t("dash.statusUpdate")}</label><select id="consultation-status" disabled={busy} value="" onChange={(event) => { if (event.target.value) void updateStatus(event.target.value as ConsultationStatus); }} className="mt-2 min-h-11 w-full rounded-xl border border-line bg-surface px-3"><option value="">{t("dash.chooseAction")}</option>{actions.map((action) => <option value={action} key={action}>{t(statusLabel(action))}</option>)}</select></div>}
              <section className="mt-6 border-t border-line pt-4"><h3 className="font-semibold">{t("dash.notes")}</h3><p className="mt-1 text-xs leading-5 text-muted">{t("dash.notesBoundary")}</p>
                {detail.consent_status === "granted" ? notesUnavailable ? <div role="alert" className="mt-3 text-sm text-muted"><p>{t("dash.notesUnavailable")}</p><button type="button" disabled={busy} onClick={() => void retryNotes()} className="mt-2 min-h-11 px-2 underline">{t("dash.retry")}</button></div> : <>
                  {notes.length ? <ul className="mt-3 space-y-3">{notes.map((note) => <li key={note.id} className="rounded-xl bg-beige-50 p-3 text-sm"><p className="whitespace-pre-wrap">{note.body}</p>{note.created_at && <time className="mt-2 block text-xs text-muted">{safeDate(note.created_at, lang)}</time>}</li>)}</ul> : <p className="mt-3 text-sm text-muted">{t("dash.noNotes")}</p>}
                  <form className="mt-3 space-y-2" onSubmit={(event) => void saveNote(event)}><label htmlFor="confidential-note" className="block text-sm font-medium">{t("dash.addNote")}</label><textarea id="confidential-note" maxLength={10000} value={noteText} onChange={(event) => setNoteText(event.target.value)} className="min-h-24 w-full rounded-xl border border-line bg-white p-3" placeholder={t("dash.notePlaceholder")} /><button type="submit" disabled={busy || !noteText.trim()} className="min-h-11 rounded-xl bg-pink-700 px-4 font-medium text-white disabled:opacity-50">{t("common.save")}</button></form>
                </> : <p className="mt-3 text-sm text-muted">{t("dash.notesConsentRequired")}</p>}
              </section>
            </> : <p className="mt-4 text-sm text-muted" role="status">{t("common.loading")}</p>}
          </>}
        </div>
      </section>}

    <section aria-labelledby="profile-title" className="product-card mt-8">
      <h2 id="profile-title" className="font-display text-xl font-semibold">{t("dash.profile")}</h2>
      {profileError ? <div className="mt-3 text-sm text-muted"><p>{t("dash.profileUnavailable")}</p><button className="mt-2 min-h-11 px-2 underline" onClick={() => void reload()}>{t("dash.retry")}</button></div> : profile ? (
        <div className="mt-3">
          {profile.active !== undefined && <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4">
            <div>
              <p className="text-sm font-medium">{t("dash.availability")}</p>
              <p className="text-sm text-muted">{t(profile.active ? "dash.availableOn" : "dash.availableOff")}</p>
            </div>
            <button type="button" disabled={availabilityBusy} onClick={() => void toggleAvailability()} className={`min-h-11 rounded-xl px-4 text-sm font-medium ${profile.active ? "border border-line text-muted" : "bg-pink-700 text-white"}`}>
              {t(profile.active ? "dash.pauseAvailability" : "dash.resumeAvailability")}
            </button>
          </div>}
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {profile.display_name && <div><dt className="font-medium">{t("dash.profileName")}</dt><dd className="text-muted">{profile.display_name}</dd></div>}
          {!!profile.languages?.length && <div><dt className="font-medium">{t("dash.languages")}</dt><dd className="text-muted">{profile.languages.join(", ")}</dd></div>}
          {!!profile.specialties?.length && <div><dt className="font-medium">{t("dash.specialties")}</dt><dd className="text-muted">{profile.specialties.join(", ")}</dd></div>}
          {profile.verification_status && <div><dt className="font-medium">{t("dash.verification")}</dt><dd className="text-muted">{profile.verification_status}</dd></div>}
          {profile.biography && <div className="sm:col-span-2"><dt className="font-medium">{t("dash.biography")}</dt><dd className="text-muted">{profile.biography}</dd></div>}
          </dl>
        </div>
      ) : <p className="mt-3 text-sm text-muted">{t("dash.profileUnavailable")}</p>}
    </section>
  </PageContainer>;
}
