"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox, FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { chatApi } from "@/lib/api/chat";
import {
  createSurvivorConsultation,
  type ConsultationCategory,
} from "@/lib/api/consultations";
import { useAuth } from "@/lib/auth/AuthContext";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import type { Professional } from "@/types/chat";

const CATEGORIES: ConsultationCategory[] = ["lawyer", "psychologist", "counselor"];
const STATUS_KEYS: Record<string, Key> = {
  submitted: "consultation.status.submitted", assigned: "consultation.status.assigned", accepted: "consultation.status.accepted",
  declined: "consultation.status.declined", scheduled: "consultation.status.scheduled", in_progress: "consultation.status.inProgress",
  completed: "consultation.status.completed", cancelled: "consultation.status.cancelled", reassignment_required: "consultation.status.reassignment",
};

/** Verified in-app professionals a survivor can request a consultation from.
 * Distinct from the provider directory below: these are credential-verified accounts. */
export function ConsultationDirectory() {
  const { me } = useAuth();
  const { t } = useI18n();
  const [pros, setPros] = useState<Professional[] | null>(null);
  const [category, setCategory] = useState<ConsultationCategory | "">("");
  const [selected, setSelected] = useState<Professional | null>(null);
  const [description, setDescription] = useState("");
  const [contact, setContact] = useState("");
  const [shareDescription, setShareDescription] = useState(true);
  const [shareContact, setShareContact] = useState(false);
  const [shareIdentity, setShareIdentity] = useState(false);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [done, setDone] = useState(false);
  const [createdStatus, setCreatedStatus] = useState<string | null>(null);
  const submissionLock = useRef(false);

  const isSurvivor = me?.role === "survivor";

  useEffect(() => {
    if (!isSurvivor) return;
    chatApi.professionals()
      .then((list) => setPros(list.filter((p) => CATEGORIES.includes(p.role as ConsultationCategory))))
      .catch(() => setPros([]));
  }, [isSurvivor]);

  if (!isSurvivor || pros === null) return null;

  const visible = category ? pros.filter((p) => p.role === category) : pros;

  function openRequest(pro: Professional) {
    setSelected(pro); setDescription(""); setContact("");
    setShareDescription(true); setShareContact(false); setShareIdentity(false);
    setConsent(false); setError(null); setDone(false); setCreatedStatus(null); submissionLock.current = false;
  }

  async function submit() {
    if (!selected || !consent || !description.trim() || submissionLock.current) return;
    submissionLock.current = true;
    setSubmitting(true); setError(null);
    try {
      const created = await createSurvivorConsultation({
        category: selected.role as ConsultationCategory,
        description: description.trim(),
        contact: contact.trim() || null,
        consent: {
          granted: true,
          share_description: shareDescription,
          share_contact: shareContact,
          share_identity: shareIdentity,
        },
      });
      setCreatedStatus(created.status);
      setDone(true);
    } catch (err) {
      setError(errorKey(err));
    } finally {
      submissionLock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="verified-professionals" className="mb-6">
      <Card>
        <h2 id="verified-professionals" className="font-semibold">{t("sup.pros.title")}</h2>
        <p className="mt-1 text-sm text-muted">{t("sup.pros.body")}</p>
        <div className="mt-3 max-w-xs">
          <Select value={category} onChange={(event) => setCategory(event.target.value as ConsultationCategory | "")} aria-label={t("sup.pros.category")}>
            <option value="">{t("sup.type.all")}</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t(`role.${c}` as Key)}</option>)}
          </Select>
        </div>
        {visible.length === 0 ? (
          <p className="mt-4 text-sm text-muted">{t("sup.pros.empty")}</p>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {visible.map((pro) => (
              <li key={pro.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-4">
                <div className="min-w-0">
                  <p className="font-medium">{pro.alias}</p>
                  <p className="text-sm text-muted">{t(`role.${pro.role}` as Key)}{pro.languages ? ` · ${pro.languages}` : ""}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge tone="success">{t("common.verified")}</StatusBadge>
                  <Button variant="secondary" onClick={() => openRequest(pro)}>{t("sup.pros.request")}</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal open={Boolean(selected)} title={t("consult.title")} onClose={() => { if (!submitting) setSelected(null); }}>
        {done ? (
          <div>
            <p className="text-sm leading-6 text-muted">{t("consult.success")}</p>
            {createdStatus ? <StatusBadge tone="success">{t(STATUS_KEYS[createdStatus] ?? "consultation.status.submitted")}</StatusBadge> : null}
            <div className="mt-5 flex justify-end">
              <Link href="/home" className="inline-flex min-h-11 items-center rounded-xl bg-pink-700 px-4 text-sm font-medium text-white">{t("consult.viewStatus")}</Link>
            </div>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <p className="text-sm leading-6 text-muted">
              {t("consult.body", { alias: selected?.alias ?? "", role: selected ? t(`role.${selected.role}` as Key) : "" })}
            </p>
            <div>
              <FieldLabel htmlFor="consult-desc">{t("consult.descLabel")}</FieldLabel>
              <Textarea id="consult-desc" value={description} required maxLength={4000} onChange={(event) => setDescription(event.target.value)} placeholder={t("consult.descPlaceholder")} />
            </div>
            <div>
              <FieldLabel htmlFor="consult-contact">{t("consult.contactLabel")}</FieldLabel>
              <Input id="consult-contact" value={contact} maxLength={320} onChange={(event) => setContact(event.target.value)} placeholder={t("consult.contactPlaceholder")} />
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{t("consult.sharing")}</legend>
              <Checkbox id="share-desc" label={t("consult.shareDesc")} checked={shareDescription} onChange={(event) => setShareDescription(event.target.checked)} />
              <Checkbox id="share-contact" label={t("consult.shareContact")} checked={shareContact} onChange={(event) => setShareContact(event.target.checked)} />
              <Checkbox id="share-identity" label={t("consult.shareIdentity")} checked={shareIdentity} onChange={(event) => setShareIdentity(event.target.checked)} />
            </fieldset>
            <Checkbox id="consult-consent" label={t("consult.consent")} checked={consent} required onChange={(event) => setConsent(event.target.checked)} />
            {error ? <p role="alert" className="text-sm text-danger">{t(error)}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={submitting} onClick={() => setSelected(null)}>{t("common.cancel")}</Button>
              <Button type="submit" disabled={!consent || !description.trim() || submitting}>
                {submitting ? t("common.loading") : t("consult.submit")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
