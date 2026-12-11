"use client";

import { useState } from "react";
import { ConfirmAction, type ConfirmSpec } from "@/components/shared/ConfirmAction";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api/client";
import { useI18n, type Key } from "@/lib/i18n";
import { adminError, fieldClass, Filter, Heading, LoadState, panelClass, useAdminData, verificationKey, verifications } from "@/features/admin/shared";

const textFields = [
  ["name", "admin.providerName", 160], ["service_type", "admin.category", 40],
  ["description", "admin.description", 5000], ["service_area", "sup.area", 160],
  ["languages", "sup.languages", 160], ["contact_method", "sup.contact", 160],
  ["availability", "sup.availability", 160], ["accessibility", "sup.accessibility", 500],
  ["phone_number", "admin.phone", 80, "tel", true], ["email", "auth.email", 254, "email", true],
  ["website", "admin.website", 500, "url", true], ["eligibility_information", "admin.eligibility", 2000, "text", true],
  ["verification_source", "admin.source", 500, "url"], ["verification_method", "admin.method", 200],
  ["last_verified", "admin.checkedDate", 10, "date"], ["source_publication_date", "admin.sourceDate", 10, "date", true],
  ["direct_verification_date", "admin.directDate", 10, "date", true],
] as const;
const statusFields = [
  ["verification_status", "admin.verification"], ["phone_verification_status", "admin.phoneVerification"],
  ["email_verification_status", "admin.emailVerification"],
] as const;
const path = "/admin/providers";
const requiredFields = new Set(["name", "service_type", "description", "service_area", "languages",
  "verification_source", "verification_method", "last_verified"]);
type Form = Record<string, string>;
type Provider = Partial<Record<typeof textFields[number][0] | typeof statusFields[number][0], string | null>> & {
  id: string; name: string; needs_review: boolean; review_due: string | null;
};

export default function AdminProviders() {
  const { t } = useI18n();
  const result = useAdminData<{ items: Provider[] }>(path);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Form>({});
  const [status, setStatus] = useState("");
  const [notice, setNotice] = useState<Key>();
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);
  const rows = result.data?.items.filter((row) => status === "" || row.verification_status === status);

  function edit(row?: Provider) {
    const values: Form = {};
    for (const [key] of textFields) values[key] = row?.[key] ?? "";
    for (const [key] of statusFields) values[key] = row?.[key] ?? "PENDING_VERIFICATION";
    setForm(values);
    setEditing(row?.id ?? "");
    setNotice(undefined);
  }

  function confirmSave() {
    const body: Record<string, string | null> = { ...form };
    for (const field of textFields) {
      const key = field[0];
      const value = (form[key] ?? "").trim();
      body[key] = field[4] && !value ? null : value;
    }
    setConfirm({
      title: t("admin.confirmProvider"), body: t("admin.confirmProviderBody"), confirmLabel: t("common.save"),
      run: async () => {
        try {
          await api(editing ? "PATCH" : "POST", editing ? `${path}/${encodeURIComponent(editing)}` : path, body);
          setEditing(null);
          setNotice("admin.saved");
          result.refresh();
        } catch (cause) {
          setNotice(adminError(cause));
        }
      },
    });
  }

  return <>
    <Heading>{t("admin.providers")}</Heading>
    {notice && <p role={notice === "admin.saved" ? "status" : "alert"} className="mb-4 text-sm">{t(notice)}</p>}
    {editing !== null ? <form onSubmit={(event) => { event.preventDefault(); confirmSave(); }}
      className={`${panelClass} grid gap-4`}>
      <h2 className="text-lg font-semibold">{t(editing ? "admin.editProvider" : "admin.newProvider")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {textFields.map(([key, label, max, type = "text"]) => {
          const large = max >= 1000;
          const required = requiredFields.has(key) ||
            (key === "direct_verification_date" && form.verification_status === "DIRECTLY_VERIFIED");
          const props = {
            className: fieldClass, required, maxLength: max, value: form[key] ?? "",
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setForm({ ...form, [key]: event.target.value }),
          };
          return <label className={`grid min-w-0 gap-1 text-sm font-medium ${large ? "sm:col-span-2" : ""}`} key={key}>
            {t(label)}{large ? <textarea {...props} rows={3} /> : <input {...props} type={type} />}
          </label>;
        })}
        {statusFields.map(([key, label]) => <Filter key={key} label={label} all={false} value={form[key] ?? "PENDING_VERIFICATION"}
          options={verifications.map((value) => [value, verificationKey(value)])}
          onChange={(value) => setForm({ ...form, [key]: value })} />)}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">{t("common.save")}</Button>
        <Button type="button" variant="secondary" onClick={() => { setNotice(undefined); setEditing(null); }}>{t("common.cancel")}</Button>
      </div>
    </form> : <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Filter label="admin.verification" options={verifications.map((value) => [value, verificationKey(value)])}
          value={status} onChange={setStatus} />
        <Button onClick={() => edit()}>{t("admin.newProvider")}</Button>
      </div>
      <LoadState {...result} retry={result.refresh} empty={rows?.length === 0} />
      {rows && <ul className="grid gap-3 lg:grid-cols-2">
        {rows.map((row) => <li key={row.id} className={panelClass}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0"><h2 className="break-words font-semibold">{row.name}</h2>
              <p className="text-sm text-muted">{row.service_area}</p></div>
            <span className="rounded-lg bg-beige-50 px-2 py-1 text-xs font-medium">{t(verificationKey(row.verification_status ?? ""))}</span>
          </div>
          <dl className="my-3 grid gap-1 text-sm">
            {row.verification_source && <div><dt className="font-medium">{t("admin.source")}</dt>
              <dd className="break-all">{row.verification_source.startsWith("https://")
                ? <a className="text-pink-700 underline" href={row.verification_source} target="_blank" rel="noopener noreferrer">{row.verification_source}</a>
                : row.verification_source}</dd></div>}
            {row.verification_method && <div><dt className="font-medium">{t("admin.method")}</dt><dd className="break-words">{row.verification_method}</dd></div>}
            {row.last_verified && <div><dt className="font-medium">{t("admin.checkedDate")}</dt><dd>{row.last_verified}</dd></div>}
            {row.needs_review && <div><dt className="font-medium">{t("admin.reviewDue")}</dt><dd>{row.review_due}</dd></div>}
          </dl>
          <Button variant="secondary" onClick={() => edit(row)}>{t("admin.editProvider")}</Button>
        </li>)}
      </ul>}
    </>}
    <ConfirmAction spec={confirm} onClose={() => setConfirm(null)} />
  </>;
}
