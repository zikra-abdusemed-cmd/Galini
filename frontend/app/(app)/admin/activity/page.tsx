"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { ActivityList, Heading, LoadState, PageNav, panelClass, useAdminData, type Activity, type Page } from "@/features/admin/shared";

export default function AdminActivity() {
  const { t } = useI18n();
  const [offset, setOffset] = useState(0);
  const result = useAdminData<Page<Activity>>(`/admin/activity?offset=${offset}`);
  return <>
    <Heading>{t("admin.activity")}</Heading>
    <LoadState {...result} retry={result.refresh} />
    {result.data && <><div className={panelClass}><ActivityList entries={result.data.items} /></div>
      <PageNav offset={offset} more={result.data.has_more} onChange={setOffset} /></>}
  </>;
}
