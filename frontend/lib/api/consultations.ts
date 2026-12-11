import { api } from "@/lib/api";

// Provisional frontend contract. Reconcile these paths and schemas with the teammate's OpenAPI spec.
export type ConsultationStatus = "submitted" | "assigned" | "accepted" | "declined" | "scheduled" | "in_progress" | "completed" | "cancelled" | "reassignment_required";
type Envelope<T> = { data: T };
type SharedFields = { id: string; reference?: string | null; category?: string | null; version?: number; status: ConsultationStatus; submitted_at?: string | null; updated_at?: string | null; consent_status?: "granted" | "denied" | "withdrawn" | "pending" | null; appointment?: { starts_at?: string | null; timezone?: string | null } | null };

// Deliberately separate schemas: fields available to one professional role are not implied for another.
export type LawyerConsultation = SharedFields & { legal_topic?: string | null; survivor_description?: string | null; survivor_alias?: string | null; contact_preference?: string | null; allowed_actions?: ConsultationStatus[] };
export type PsychologistConsultation = SharedFields & { support_topic?: string | null; survivor_description?: string | null; survivor_alias?: string | null; contact_preference?: string | null; allowed_actions?: ConsultationStatus[] };
export type CounselorConsultation = SharedFields & { support_topic?: string | null; survivor_description?: string | null; survivor_alias?: string | null; contact_preference?: string | null; allowed_actions?: ConsultationStatus[] };
export type SurvivorConsultation = { id: string; reference?: string | null; category?: string | null; submitted_at?: string | null; status: ConsultationStatus; version?: number; professional_id?: string | null; professional?: { alias?: string | null; role?: "lawyer" | "psychologist" | "counselor" | null } | null; appointment?: { starts_at?: string | null; timezone?: string | null } | null; consent_status?: "granted" | "denied" | "withdrawn" | "pending" | null; allowed_actions?: "cancel"[]; consent?: { granted: boolean; share_description: boolean; share_contact: boolean; share_identity: boolean } };
// Workflow-only schema for any future admin surface. It intentionally has no survivor description,
// contact information, or confidential-note fields.
export type AdminWorkflowMetadata = { id: string; status: ConsultationStatus; assigned_role?: "lawyer" | "psychologist" | "counselor" | null; assignment_updated_at?: string | null };
export type ConsultationNote = { id: string; body: string; created_at?: string | null; author_alias?: string | null };
export type ProfessionalProfile = { professional_id?: string; category?: string; active?: boolean; display_name?: string | null; languages?: string[] | null; specialties?: string[] | null; biography?: string | null; verification_status?: string | null };
function isConsultationRecord(value: unknown): value is { id: string; status: string } {
  return typeof value === "object" && value !== null && typeof (value as { id?: unknown }).id === "string" && typeof (value as { status?: unknown }).status === "string";
}

export const consultationPaths = {
  create: "/api/v1/consultations",
  mine: "/api/v1/consultations/mine",
  cancel: (id: string) => `/api/v1/consultations/${encodeURIComponent(id)}/cancel`,
  consent: (id: string) => `/api/v1/consultations/${encodeURIComponent(id)}/consent`,
  professionalList: "/api/v1/professional/consultations",
  professionalProfile: "/api/v1/professional/profile",
  detail: (id: string) => `/api/v1/professional/consultations/${encodeURIComponent(id)}`,
  status: (id: string) => `/api/v1/professional/consultations/${encodeURIComponent(id)}/status`,
  notes: (id: string) => `/api/v1/professional/consultations/${encodeURIComponent(id)}/notes`,
} as const;

export async function getSurvivorConsultations() {
  const response = await api<Envelope<{ items?: SurvivorConsultation[] }>>(consultationPaths.mine, { cache: "no-store" });
  const items: unknown = response?.data?.items;
  return Array.isArray(items) ? items.filter(isConsultationRecord) as SurvivorConsultation[] : [];
}
export async function cancelSurvivorConsultation(id: string, version: number) {
  await api<Envelope<unknown>>(consultationPaths.cancel(id), { method: "PATCH", cache: "no-store", body: JSON.stringify({ version }) });
}
export type ConsultationCategory = "lawyer" | "psychologist" | "counselor";
export async function createSurvivorConsultation(body: {
  category: ConsultationCategory;
  description: string;
  contact?: string | null;
  consent: { granted: boolean; share_description: boolean; share_contact: boolean; share_identity: boolean };
}) {
  return (await api<Envelope<SurvivorConsultation>>(consultationPaths.create, {
    method: "POST", cache: "no-store", body: JSON.stringify(body),
  })).data;
}
export async function updateSurvivorConsultationConsent(id: string, version: number, consent: { granted: boolean; share_description: boolean; share_contact: boolean; share_identity: boolean }) {
  return (await api<Envelope<SurvivorConsultation>>(consultationPaths.consent(id), {
    method: "PATCH", cache: "no-store", body: JSON.stringify({ version, consent }),
  })).data;
}
export async function setProfessionalAvailability(active: boolean) {
  return (await api<Envelope<ProfessionalProfile>>(consultationPaths.professionalProfile, {
    method: "PATCH", cache: "no-store", body: JSON.stringify({ active }),
  })).data;
}
export async function getProfessionalList<R extends "lawyer" | "psychologist" | "counselor">(role: R) {
  void role;
  const result = await api<Envelope<{ items?: (R extends "lawyer" ? LawyerConsultation[] : R extends "psychologist" ? PsychologistConsultation[] : CounselorConsultation[]) }>>(consultationPaths.professionalList, { cache: "no-store" });
  const items: unknown = result?.data?.items;
  return (Array.isArray(items) ? items.filter(isConsultationRecord) : []) as (R extends "lawyer" ? LawyerConsultation[] : R extends "psychologist" ? PsychologistConsultation[] : CounselorConsultation[]);
}
export async function getProfessionalProfile() {
  return (await api<Envelope<ProfessionalProfile>>(consultationPaths.professionalProfile, { cache: "no-store" })).data;
}
export async function getProfessionalDetail<R extends "lawyer" | "psychologist" | "counselor">(id: string) {
  const response = await api<Envelope<(R extends "lawyer" ? LawyerConsultation : R extends "psychologist" ? PsychologistConsultation : CounselorConsultation)>>(consultationPaths.detail(id), { cache: "no-store" });
  if (!response?.data || typeof response.data !== "object") throw new Error("Consultation unavailable");
  return response.data;
}
export async function setConsultationStatus(id: string, status: ConsultationStatus, version: number) {
  return (await api<Envelope<{ status: ConsultationStatus }>>(consultationPaths.status(id), { method: "PATCH", cache: "no-store", body: JSON.stringify({ version, status }) })).data;
}
export async function getConfidentialNotes(id: string) {
  return (await api<Envelope<{ items?: ConsultationNote[] }>>(consultationPaths.notes(id), { cache: "no-store" })).data.items ?? [];
}
export async function addConfidentialNote(id: string, body: string, version: number) {
  return (await api<Envelope<ConsultationNote>>(consultationPaths.notes(id), { method: "POST", cache: "no-store", body: JSON.stringify({ version, body }) })).data;
}
