"use client";

import { Button } from "@/components/ui/Button";
import Link from "next/link";
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Feedback";
import { Checkbox, FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { api, ApiClientError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";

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
};

export default function SupportPage() {
  const { t } = useI18n();
  const [items, setItems] = useState<Provider[]>([]);
  const [serviceType, setServiceType] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ serviceType: "", query: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Provider | null>(null);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("Email listed on the profile");
  const [shareSummary, setShareSummary] = useState(false);
  const [consent, setConsent] = useState(false);
  const [recorded, setRecorded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const sending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (filters.serviceType) params.set("service_type", filters.serviceType);
    if (filters.query) params.set("q", filters.query);
    const suffix = params.toString() ? `?${params}` : "";
    api<{ data: { items: Provider[] } }>(`/api/v1/providers${suffix}`, { signal: controller.signal })
      .then((response) => { if (!controller.signal.aborted) setItems(response.data.items); })
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof ApiClientError ? err.body.message : "Unable to load listings."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters]);

  async function submitRequest() {
    if (!selected || !consent || !message.trim() || recorded || sending.current) return;
    sending.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      await api("/api/v1/consultation-requests", {
      method: "POST",
      body: JSON.stringify({
        provider_id: selected.id,
        contact_preference: contact,
        message,
        share_incident_summary: shareSummary,
        consent_acknowledged: consent,
      }),
      });
      setRecorded(true);
      setMessage("");
    } catch {
      setSaveError(true);
    } finally {
      sending.current = false;
      setSaving(false);
    }
  }

  function openRequest(provider: Provider) {
    setSelected(provider);
    setRecorded(false);
    setSaveError(false);
    setMessage("");
    setContact("Email listed on the profile");
    setConsent(false);
    setShareSummary(false);
  }

  return (
    <div className="max-w-5xl">
      <PageHeader
        eyebrow="Find Support"
        title="Explore support at your own pace"
        description={t("consultation.directoryNote")}
      />
      <section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-card border-l-2 border-brand bg-brand-soft p-4" aria-labelledby="professional-chat">
        <div>
          <h2 id="professional-chat" className="font-semibold">Professional chat</h2>
          <p className="mt-1 text-sm leading-6 text-muted">Open chat to see available professionals and manage your conversations.</p>
        </div>
        <Link href="/support/chat" className="inline-flex min-h-control items-center rounded-control bg-brand px-4 text-sm text-on-action hover:bg-brand-hover">Open professional chat</Link>
      </section>
      <h2 className="mb-3 text-lg font-semibold">Provider directory</h2>
      <form className="mb-5 grid items-end gap-3 border-y border-line py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]" onSubmit={(event) => {
        event.preventDefault();
        setFilters({ serviceType, query: query.trim() });
      }}>
        <div>
        <FieldLabel htmlFor="support-type">Service type</FieldLabel>
        <Select id="support-type" value={serviceType} onChange={(event) => setServiceType(event.target.value)}>
          <option value="">All types</option>
          <option value="legal">Legal</option>
          <option value="counseling">Counseling</option>
          <option value="protection">Protection</option>
          <option value="civil-society">Civil society</option>
        </Select>
        </div>
        <div>
        <FieldLabel htmlFor="support-search">Provider name or area</FieldLabel>
        <Input
          id="support-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search names or areas"
        />
        </div>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>
      {loading ? <LoadingState label="Loading support options" /> : error ? (
        <div className="space-y-3"><ErrorState>{error}</ErrorState>
          <Button variant="secondary" onClick={() => setFilters({ ...filters })}>Retry directory search</Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState title="No listings match">Try another filter. Demo data is limited on purpose.</EmptyState>
      ) : (
        <div className="divide-y divide-line">
          {items.map((item) => (
            <article key={item.id} className="py-4">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-lg font-semibold">{item.name}</h3>
                <StatusBadge tone={item.verified && !item.demonstration ? "success" : "warning"}>
                  {item.demonstration ? "Demo" : item.verified ? "Verified" : "Unverified"}
                </StatusBadge>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted">{item.description}</p>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                {Object.entries({ Area: item.service_area, Languages: item.languages, Contact: item.contact_method,
                  Availability: item.availability, Accessibility: item.accessibility }).map(([label, value]) => (
                    <div key={label} className="min-w-0 [overflow-wrap:anywhere]"><dt className="inline font-medium">{label}: </dt><dd className="inline text-muted">{value}</dd></div>
                  ))}
              </dl>
              <p className="mt-3 text-xs text-muted">{item.trust_note}</p>
              <Button className="mt-4" variant="secondary" onClick={() => openRequest(item)}>
                {t("consultation.open")}
              </Button>
            </article>
          ))}
        </div>
      )}
      <Modal
        open={Boolean(selected)}
        title={t("consultation.title")}
        onClose={() => { if (!sending.current) { setSelected(null); setMessage(""); setContact(""); } }}
      >
        <p id="consultation-privacy" className="mb-4 text-sm leading-6 text-muted">
          {t("consultation.privacy")}
        </p>
        {recorded ? <p role="status" className="rounded-control bg-success-soft px-4 py-3 text-sm text-success">{t("consultation.recorded")}</p> : (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void submitRequest(); }}>
          <div>
            <FieldLabel htmlFor="contact-pref">{t("consultation.contact")}</FieldLabel>
            <Input id="contact-pref" required minLength={3} maxLength={80} value={contact} onChange={(event) => setContact(event.target.value)} aria-describedby="consultation-privacy" disabled={saving} />
          </div>
          <div>
            <FieldLabel htmlFor="message">{t("consultation.message")}</FieldLabel>
            <Textarea id="message" required maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} aria-describedby="consultation-privacy" disabled={saving} />
          </div>
          <Checkbox
            id="share"
            label={t("consultation.summary")}
            checked={shareSummary}
            onChange={(event) => setShareSummary(event.target.checked)}
          />
          <Checkbox
            id="consent"
            label={t("consultation.consent")}
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          {saveError && <ErrorState>Galini could not confirm that your request was saved. Sending again may record a second copy.</ErrorState>}
          <Button type="submit" loading={saving} disabled={!consent || !message.trim()}>
            {t("consultation.submit")}
          </Button>
        </form>)}
      </Modal>
    </div>
  );
}
