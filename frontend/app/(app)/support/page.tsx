"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Feedback";
import { Checkbox, FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { api, ApiClientError } from "@/lib/api";
import { useEffect, useState } from "react";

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
  const [items, setItems] = useState<Provider[]>([]);
  const [serviceType, setServiceType] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Provider | null>(null);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("Email listed on the profile");
  const [shareSummary, setShareSummary] = useState(false);
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<string | null>(null);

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
      .catch((err) => setError(err instanceof ApiClientError ? err.body.message : "Unable to load listings."))
      .finally(() => setLoading(false));
  }, [serviceType]);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      await load();
    } finally {
      setLoading(false);
    }
  }

  async function submitRequest() {
    if (!selected) return;
    const response = await api<{ data: { note: string } }>("/api/v1/consultation-requests", {
      method: "POST",
      body: JSON.stringify({
        provider_id: selected.id,
        contact_preference: contact,
        message,
        share_incident_summary: shareSummary,
        consent_acknowledged: consent,
      }),
    });
    setResult(response.data.note);
  }

  if (loading && items.length === 0) return <LoadingState label="Loading support options" />;

  return (
    <div>
      <PageHeader
        eyebrow="Find Support"
        title="Browse options. You do not have to contact anyone."
        description="Current listings are demonstration data. They are not verified referrals, and Galini will not send your incident details unless you explicitly consent."
      />
      {error ? <ErrorState>{error}</ErrorState> : null}
      <form className="mb-6 flex flex-wrap gap-3" onSubmit={search}>
        <Select value={serviceType} onChange={(event) => setServiceType(event.target.value)} aria-label="Service type">
          <option value="">All types</option>
          <option value="legal">Legal</option>
          <option value="counseling">Counseling</option>
          <option value="protection">Protection</option>
          <option value="civil-society">Civil society</option>
        </Select>
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search names or areas"
          aria-label="Search providers"
          className="max-w-xs"
        />
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>
      {items.length === 0 ? (
        <EmptyState title="No listings match">Try another filter. Demo data is limited on purpose.</EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-2xl">{item.name}</h2>
                <StatusBadge tone={item.verified ? "success" : "warning"}>
                  {item.demonstration ? "Demo" : item.verified ? "Verified" : "Unverified"}
                </StatusBadge>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted">{item.description}</p>
              <dl className="mt-4 space-y-1 text-sm">
                <div>Area: {item.service_area}</div>
                <div>Languages: {item.languages}</div>
                <div>Contact: {item.contact_method}</div>
                <div>Availability: {item.availability}</div>
                <div>Accessibility: {item.accessibility}</div>
              </dl>
              <p className="mt-3 text-xs text-muted">{item.trust_note}</p>
              <Button className="mt-4" variant="secondary" onClick={() => { setSelected(item); setResult(null); setConsent(false); }}>
                Request contact
              </Button>
            </Card>
          ))}
        </div>
      )}
      <Modal
        open={Boolean(selected)}
        title="Before anything is shared"
        onClose={() => setSelected(null)}
      >
        <p className="mb-4 text-sm leading-6 text-muted">
          The message below is what would be stored with this request. Galini will not attach evidence
          files or assistant conversations. Demo listings are not messaged in real life.
        </p>
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="contact-pref">How you prefer to be reached</FieldLabel>
            <Input id="contact-pref" value={contact} onChange={(event) => setContact(event.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="message">Message</FieldLabel>
            <Textarea id="message" value={message} onChange={(event) => setMessage(event.target.value)} />
          </div>
          <Checkbox
            id="share"
            label="I understand this message would be the only incident information shared."
            checked={shareSummary}
            onChange={(event) => setShareSummary(event.target.checked)}
          />
          <Checkbox
            id="consent"
            label="I consent to record this request in Galini."
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          {result ? <p className="text-sm text-success">{result}</p> : null}
          <Button onClick={() => void submitRequest()} disabled={!consent || !message}>
            Submit request
          </Button>
        </div>
      </Modal>
    </div>
  );
}
