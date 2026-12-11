"use client";

import { useEffect, useState } from "react";
import { ContentLanguageNotice } from "@/components/shared/ContentLanguageNotice";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/Feedback";
import { PageContainer } from "@/components/ui/FeatureLayout";
import { api } from "@/lib/api";
import { safetyContentLanguage, type SafetyInstructions } from "@/lib/api/plan";
import { errorText, translate, useI18n } from "@/lib/i18n";

export default function GeneralSafetyPage() {
  const { lang, t } = useI18n();
  const [data, setData] = useState<SafetyInstructions>();
  const contentLang = data ? safetyContentLanguage(data.groups, lang) : lang;
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<{ data: SafetyInstructions }>("/api/v1/public/safety-plan", {
      credentials: "omit", signal: controller.signal,
    })
      .then((response) => setData(response.data))
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(err); });
    return () => controller.abort();
  }, []);

  return (
    <PageContainer width="narrow">
      <PageHeader title={t("public.safety")} description={t("plan.intro")} />
      <ContentLanguageNotice actual={contentLang} reviewRequired={data?.translation_review?.[contentLang] === "review_required"} />
      <section aria-labelledby="safety-first" className="mb-6 rounded-card border border-line bg-beige-50 p-4">
        <h2 id="safety-first" className="font-medium">{t("plan.safetyTitle")}</h2>
        <p lang={contentLang} className="mt-1 text-sm leading-6">{translate(contentLang, "plan.safetyBody")}</p>
      </section>
      {error ? <ErrorState>{errorText(error, t)}</ErrorState> : !data ? <LoadingState label={t("common.loading")} /> :
        data.groups.map((group) => (
          <section key={group.id} aria-labelledby={`safety-${group.id}`} className="mb-6">
            <h2 lang={contentLang} id={`safety-${group.id}`} className="mb-2 text-lg font-semibold">{group.title[contentLang]}</h2>
            <ul className="grid gap-3">
              {group.items.map((item) => (
                <li key={item.id} className="rounded-card border border-line bg-surface p-4 text-sm leading-6">
                  <h3 lang={contentLang} className="font-medium">{item.title[contentLang]}</h3>
                  <p lang={contentLang} className="mt-1">{item.why[contentLang]}</p>
                  {item.caution && <p className="mt-2 text-muted"><strong>{t("plan.caution")}</strong>{" "}<span lang={contentLang}>{item.caution[contentLang]}</span></p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
    </PageContainer>
  );
}
