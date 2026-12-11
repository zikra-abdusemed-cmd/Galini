"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n";
import { Filter, Heading, LoadState, PageNav, fieldClass, panelClass, roleKey, roles, sessionStates, useAdminData, type Page } from "@/features/admin/shared";

interface Account {
  id: string; alias: string; role: string; verified: boolean; is_demo: boolean;
  session_status: typeof sessionStates[number];
}

export default function AdminUsers() {
  const { t } = useI18n();
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [offset, setOffset] = useState(0);
  const params = new URLSearchParams({ q: query, offset: String(offset) });
  if (role) params.set("role", role);
  if (status) params.set("session_status", status);
  const result = useAdminData<Page<Account>>(`/admin/users?${params}`);

  return <>
    <Heading>{t("admin.users")}</Heading>
    <p className="mb-4 text-sm text-muted">{t("admin.userPolicy")}{" "}
      <Link className="text-pink-700 underline" href="/admin/professional-applications">{t("professional.review")}</Link>
    </p>
    <div className={`${panelClass} mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr]`}>
      <form className="flex min-w-0 items-end gap-2" onSubmit={(event) => { event.preventDefault(); setOffset(0); setQuery(draft.trim()); }}>
        <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium">{t("admin.searchUsers")}
          <input className={fieldClass} type="search" value={draft} maxLength={80} onChange={(event) => setDraft(event.target.value)} />
        </label>
        <Button type="submit">{t("admin.search")}</Button>
      </form>
      <Filter label="admin.role" value={role} onChange={(value) => { setOffset(0); setRole(value); }}
        options={roles.map((item) => [item, `role.${item}`])} />
      <Filter label="admin.session" value={status} onChange={(value) => { setOffset(0); setStatus(value); }}
        options={sessionStates.map((item) => [item, `admin.${item}`])} />
    </div>
    <LoadState {...result} retry={result.refresh} empty={result.data?.items.length === 0} />
    {result.data && <><ul className="grid gap-2">
      {result.data.items.map((row) => <li className={`${panelClass} grid gap-2 sm:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr]`} key={row.id}>
        <div className="min-w-0"><p className="break-words font-semibold">{row.alias}</p>
          <p className="break-all text-xs text-muted">{row.id}</p></div>
        <span>{t(roleKey(row.role))}{row.is_demo && <span className="block text-xs text-muted">{t("common.demo")}</span>}</span>
        <span>{t(row.verified ? "common.verified" : "common.unverified")}</span>
        <span>{t(`admin.${row.session_status}`)}</span>
      </li>)}
    </ul><PageNav offset={offset} more={result.data.has_more} onChange={setOffset} /></>}
  </>;
}
