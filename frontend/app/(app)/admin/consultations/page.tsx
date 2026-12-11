"use client";

import { useState } from "react";
import { ConfirmAction, type ConfirmSpec } from "@/components/shared/ConfirmAction";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api/client";
import { locale, useI18n, type Key } from "@/lib/i18n";
import { adminError, categories, Filter, Heading, LoadState, PageNav, panelClass, roleKey, statuses, useAdminData, type Page } from "@/features/admin/shared";

interface Consultation {
  id: string; category: string; status: string; version: number; created_at: string; updated_at: string;
  professional_id: string | null; consent_granted: boolean; consent_updated_at: string;
}
interface Detail extends Consultation { eligible_professionals: Page<{ id: string; alias: string }> }
const reassignable = ["assigned", "accepted", "in_progress", "declined", "reassignment_required"];
const base = "/admin/consultations";

export default function AdminConsultations() {
  const { t, lang } = useI18n();
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [assignment, setAssignment] = useState("");
  const [offset, setOffset] = useState(0);
  const [staffOffset, setStaffOffset] = useState(0);
  const [selected, setSelected] = useState("");
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);
  const [notice, setNotice] = useState<Key>();
  const params = new URLSearchParams({ offset: String(offset) });
  if (category) params.set("category", category);
  if (status) params.set("status", status);
  if (assignment) params.set("assignment", assignment);
  const list = useAdminData<Page<Consultation>>(selected ? null : `${base}?${params}`);
  const detail = useAdminData<Detail>(selected ? `${base}/${encodeURIComponent(selected)}?professional_offset=${staffOffset}` : null);
  const row = detail.data;
  const date = (time: string) => new Date(time).toLocaleString(locale(lang));

  function assign(target: { id: string; alias: string }, current: Detail) {
    const reassign = current.status !== "submitted";
    const label = reassign ? "admin.reassign" : "admin.assign";
    setConfirm({
      title: t(label), confirmLabel: t(label),
      body: t(reassign ? "admin.reassignConfirm" : "admin.assignConfirm", { name: target.alias }),
      run: async () => {
        try {
          await api(reassign ? "PATCH" : "POST", `${base}/${encodeURIComponent(current.id)}/${reassign ? "reassign" : "assign"}`,
            { version: current.version, professional_id: target.id });
          setNotice("admin.saved");
        } catch (cause) {
          setNotice(adminError(cause));
        } finally {
          setStaffOffset(0);
          detail.refresh();
        }
      },
    });
  }

  return <>
    <Heading>{t("admin.consultations")}</Heading>
    {!selected ? <>
      <div className={`${panelClass} mb-4 grid gap-3 sm:grid-cols-3`}>
        <Filter label="admin.category" value={category} onChange={(value) => { setCategory(value); setOffset(0); }}
          options={categories.map((key) => [key, `role.${key}`])} />
        <Filter label="admin.status" value={status} onChange={(value) => { setStatus(value); setOffset(0); }}
          options={statuses.map((key) => [key, `admin.${key}`])} />
        <Filter label="admin.assignment" value={assignment} onChange={(value) => { setAssignment(value); setOffset(0); }}
          options={[["assigned", "admin.assigned"], ["unassigned", "admin.unassigned"]]} />
      </div>
      <LoadState {...list} retry={list.refresh} empty={list.data?.items.length === 0} />
      {list.data && <><ul className="grid gap-2">
        {list.data.items.map((item) => <li key={item.id}>
          <button type="button" className={`${panelClass} flex w-full flex-wrap items-center justify-between gap-2 text-start hover:border-pink-400`}
            onClick={() => { setSelected(item.id); setStaffOffset(0); setNotice(undefined); }}>
            <span><strong>{t(roleKey(item.category))} · {t(`admin.${item.status}` as Key)}</strong>
              <span className="block break-all text-xs text-muted">{item.id}</span></span>
            <span className="text-sm text-muted">{t(item.professional_id ? "admin.assigned" : "admin.unassigned")} · {date(item.created_at)}</span>
          </button>
        </li>)}
      </ul><PageNav offset={offset} more={list.data.has_more} onChange={setOffset} /></>}
    </> : <>
      <Button className="mb-3" variant="secondary" onClick={() => setSelected("")}>{t("common.back")}</Button>
      {notice && <p role={notice === "admin.saved" ? "status" : "alert"} className="mb-3 text-sm">{t(notice)}</p>}
      <LoadState {...detail} retry={detail.refresh} />
      {row && <div className="grid gap-4 lg:grid-cols-2">
        <section className={panelClass}>
          <h2 className="font-semibold">{t(roleKey(row.category))} · {t(`admin.${row.status}` as Key)}</h2>
          <p className="mt-1 break-all text-xs text-muted">{row.id}</p>
          <dl className="mt-4 grid gap-3 text-sm">
            <div><dt className="font-medium">{t("admin.assignment")}</dt><dd className="break-all">{row.professional_id ?? t("admin.unassigned")}</dd></div>
            <div><dt className="font-medium">{t("admin.consent")}</dt><dd>{t(row.consent_granted ? "admin.granted" : "admin.notGranted")} · {date(row.consent_updated_at)}</dd></div>
            <div><dt className="font-medium">{t("admin.updated")}</dt><dd>{date(row.updated_at)}</dd></div>
          </dl>
        </section>
        {(reassignable.includes(row.status) || row.status === "submitted") &&
          <section className={panelClass}>
            <h2 className="mb-3 font-semibold">{t("admin.eligible")}</h2>
            {row.status === "submitted" && !row.consent_granted
              ? <p className="text-sm text-muted">{t("admin.awaitingConsent")}</p>
              : <>
                {!row.eligible_professionals.items.length && <p className="text-sm text-muted">{t("admin.noEligible")}</p>}
                <ul className="divide-y divide-line">
                  {row.eligible_professionals.items.map((person) => <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0 break-words">{person.alias}</span>
                    <Button onClick={() => assign(person, row)} variant="secondary">{t(row.status === "submitted" ? "admin.assign" : "admin.reassign")}</Button>
                  </li>)}
                </ul>
                <PageNav offset={staffOffset} more={row.eligible_professionals.has_more} onChange={setStaffOffset} />
              </>}
          </section>}
      </div>}
    </>}
    <ConfirmAction spec={confirm} onClose={() => setConfirm(null)} />
  </>;
}
