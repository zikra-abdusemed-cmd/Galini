"use client";

import { Button } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/FeatureLayout";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Feedback";
import { Checkbox, FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ContentLanguageNotice } from "@/components/shared/ContentLanguageNotice";
import { ConsultationDirectory } from "@/features/support/ConsultationDirectory";
import { localizedProviderDescription } from "@/lib/i18n/provider-content";

type Provider = {
  id: string;
  name: string;
  service_type: string;
  description: string;
  service_area: string;
  languages: string;
  contact_method: string;
  availability: string;
  accessibility: string;
  verified: boolean;
  demonstration: boolean;
  trust_note: string;
  phone_number: string | null;
  email: string | null;
  website: string | null;
  eligibility_information: string | null;
  verification_source: string | null;
  last_verified: string | null;
  verification_status: string;
  source_publication_date: string | null;
  direct_verification_date: string | null;
  verification_method: string;
  needs_review: boolean;
  review_due: string | null;
  phone_pending_verification: boolean;
  email_pending_verification: boolean;
};

const SERVICE_TYPES = ["legal-assistance", "shelter", "gbv-survivor-support", "medical", "psychosocial"] as const;

function SupportPageContent() {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<Provider[]>([]);
  const [serviceType, setServiceType] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Key | null>(null);
  const [selected, setSelected] = useState<Provider | null>(null);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [shareSummary, setShareSummary] = useState(false);
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<Key | null>(null);
  const [requestError, setRequestError] = useState<Key | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    const params = new URLSearchParams();
    if (serviceType) params.set("service_type", serviceType);
    if (query) params.set("q", query);
    const suffix = params.toString() ? `?${params}` : "";
    const response = await api<{ data: { items: Provider[] } }>(`/api/v1/providers${suffix}`);
    setItems(response.data.items);
  }

  useEffect(() => {
    load()
      .catch((err) => setError(errorKey(err)))
      .finally(() => setLoading(false));
  }, [serviceType]); // eslint-disable-line react-hooks/exhaustive-deps

  async function search(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await load();
    } catch (err) {
      setError(errorKey(err));
    } finally {
      setLoading(false);
    }
  }

  async function submitRequest() {
    if (!selected) return;
    setSubmitting(true);
    setRequestError(null);
    try {
      const response = await api<{ data: { demonstration: boolean; message: string } }>("/api/v1/consultation-requests", {
        method: "POST",
        body: JSON.stringify({
          provider_id: selected.id,
          contact_preference: contact,
          message,
          share_incident_summary: shareSummary,
          consent_acknowledged: consent,
        }),
      });
      setResult(response.data.demonstration ? "sup.result.demo" : "sup.result.real");
    } catch (err) {
      setRequestError(errorKey(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && items.length === 0) return <LoadingState label={t("sup.loading")} />;

  return (
    <div>
      <PageHeader eyebrow={t("nav.support")} title={t("sup.title")} description={t("sup.description")} />
      {error ? <ErrorState>{t(error)}</ErrorState> : null}
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="font-semibold">{t("chat.title")}</h2>
          <p className="mt-1 text-sm text-muted">{t("sup.chatBody")}</p>
        </div>
        <Link href="/support/chat" className="inline-flex min-h-11 items-center rounded-xl border border-pink-200 px-4 text-sm font-medium text-pink-700 hover:bg-pink-50">
          {t("sup.chatOpen")}
        </Link>
      </Card>
      <ConsultationDirectory />
      <form className="product-card mb-6 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" onSubmit={search}>
        <Select value={serviceType} onChange={(event) => setServiceType(event.target.value)} aria-label={t("sup.type")}>
          <option value="">{t("sup.type.all")}</option>
          {SERVICE_TYPES.map((type) => <option key={type} value={type}>{t(`sup.type.${type}` as Key)}</option>)}
        </Select>
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("sup.search")}
          aria-label={t("sup.searchLabel")}
        />
        <Button type="submit" variant="secondary">
          {t("sup.filter")}
        </Button>
      </form>
      {lang !== "en" && items.length ? <p className="mb-4 text-sm text-muted">{t("ui.englishContent")}</p> : null}
      {items.length === 0 ? (
        <EmptyState title={t("sup.emptyTitle")}>{t("sup.emptyBody")}</EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id} className="product-interactive">
              {(() => {
                const description = localizedProviderDescription(item.id, lang, item.description);
                return <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-display text-2xl">{item.name}</h2>
                <StatusBadge tone={item.verification_status === "DIRECTLY_VERIFIED" ? "success" : item.verification_status === "INACTIVE" ? "danger" : item.verification_status === "PENDING_VERIFICATION" ? "warning" : "neutral"}>
                  {t(({SOURCE_CHECKED:"public.sourceChecked",DIRECTLY_VERIFIED:"public.directlyVerifiedStatus",PENDING_VERIFICATION:"public.pendingStatus",INACTIVE:"public.inactiveStatus"} as const)[item.verification_status as "SOURCE_CHECKED"|"DIRECTLY_VERIFIED"|"PENDING_VERIFICATION"|"INACTIVE"])}
                </StatusBadge>
              </div>
              <p lang={description.translated ? lang : "en"} className="mt-2 text-sm leading-6 text-muted">{description.text}</p>
              {description.translated ? <ContentLanguageNotice actual={lang} reviewRequired /> : null}
              <dl className="mt-4 space-y-1 text-sm">
                <div>{t("sup.area")}: {item.service_area}</div>
                <div>{t("sup.languages")}: {item.languages}</div>
                <div>{t("sup.contact")}: {item.contact_method}</div>
                <div>{t("sup.availability")}: {item.availability}</div>
                <div>{t("sup.accessibility")}: {item.accessibility}</div>
                {item.phone_number ? <div>{t("public.phone")}: <a className="underline" href={`tel:${item.phone_number}`}>{item.phone_number}</a></div> : null}
                {item.phone_pending_verification ? <div>{t("public.phoneWithheld")}</div> : null}
                {item.email ? <div>{t("public.email")}: <a className="underline" href={`mailto:${item.email}`}>{item.email}</a></div> : null}
                {item.email_pending_verification ? <div>{t("public.emailWithheld")}</div> : null}
                {item.website ? <div>Website: <a className="underline" href={item.website} target="_blank" rel="noreferrer">{t("public.providerInfo")}</a></div> : null}
                {item.eligibility_information ? <div>Eligibility: {item.eligibility_information}</div> : null}
                {item.verification_source ? <div>{t("public.source")}: <a className="underline" href={item.verification_source} target="_blank" rel="noreferrer">{t("public.verificationSource")}</a>{item.source_publication_date ? ` · ${t("public.sourceDate")} ${item.source_publication_date}` : ` · ${t("public.sourcePublicationMissing")}`} · {t("public.reviewed")} {item.last_verified}</div> : null}
                {item.direct_verification_date ? <div>{t("public.directlyConfirmed")}: {item.direct_verification_date}</div> : null}
                <div>{item.trust_note}{item.needs_review ? ` ${t("public.reviewDue")} ${item.review_due}.` : ""}</div>
              </dl>
              <p className="mt-3 text-xs text-muted">{t(item.demonstration ? "sup.trust.demo" : "sup.trust.recorded")}</p>
              {item.verification_status !== "INACTIVE" ? <Button className="mt-4" variant="secondary" onClick={() => {
                setSelected(item); setResult(null); setRequestError(null); setConsent(false);
              }}>
                {t("sup.request")}
              </Button> : null}
                </>;
              })()}
            </Card>
          ))}
        </div>
      )}
      <Modal open={Boolean(selected)} title={t("sup.modalTitle")} onClose={() => setSelected(null)}>
        <p className="mb-4 text-sm leading-6 text-muted">{selected ? `Recipient: ${selected.name}. Your message, contact preference, and the selected incident-summary choice will be stored encrypted in Galini. Nothing is sent to this organization. Evidence and guidance history are never attached. Use the direct contact details above if you want to contact them yourself.` : null}</p>
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="contact-pref">{t("sup.contactPref")}</FieldLabel>
            <Input id="contact-pref" value={contact} placeholder={t("sup.contactPlaceholder")} maxLength={80}
              onChange={(event) => setContact(event.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="message">{t("sup.message")}</FieldLabel>
            <Textarea id="message" value={message} maxLength={2000} onChange={(event) => setMessage(event.target.value)} />
          </div>
          <Checkbox id="share" label={t("sup.share")} checked={shareSummary} onChange={(event) => setShareSummary(event.target.checked)} />
          <Checkbox id="consent" label={t("sup.consent")} checked={consent} onChange={(event) => setConsent(event.target.checked)} />
          {result ? <p className="text-sm text-success">{t(result)}</p> : null}
          {requestError ? <p role="alert" className="text-sm text-danger">{t(requestError)}</p> : null}
          <Button onClick={() => void submitRequest()} disabled={!consent || !message || contact.trim().length < 3 || submitting}>
            {t("sup.submit")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export default function SupportPage() {
  return <PageContainer><SupportPageContent /></PageContainer>;
}
