"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  PrivacyNotice,
  StatusBadge,
} from "@/components/ui/Feedback";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { api, apiResponse, ApiClientError } from "@/lib/api";
import { useCallback, useEffect, useState } from "react";

type RecordItem = {
  id: string;
  title: string;
  category: string;
  sha256: string | null;
  uploaded_at: string | null;
  original_filename: string | null;
  user_provided_date: string | null;
  hash_limitation: string;
  retain_until?: string | null;
  description?: string | null;
  notes?: string | null;
  source_url?: string | null;
  source_reference?: string | null;
};

type SensitiveAction =
  | { kind: "zip" | "pdf"; ids: string[] }
  | { kind: "manifest" }
  | { kind: "download" | "delete" | "retention"; id: string };

type History = {
  custody_start_system_recorded_at_utc: string | null;
  audit_verification: { valid: boolean; checkpoint_verified: boolean | null };
  events: {
    event_id: string;
    event_type: string;
    operation_result: string;
    system_recorded_at_utc: string;
  }[];
};

const ACTION_TITLES = {
  zip: "Export evidence ZIP",
  pdf: "Export verification report",
  manifest: "Download manifest",
  download: "Download original",
  delete: "Delete record",
  retention: "Save retention preference",
};

function saveDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function EvidencePage() {
  const [items, setItems] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("screenshot");
  const [notes, setNotes] = useState("");
  const [description, setDescription] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceReference, setSourceReference] = useState("");
  const [userDate, setUserDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [verifyId, setVerifyId] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [sensitiveAction, setSensitiveAction] = useState<SensitiveAction | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [retentionDate, setRetentionDate] = useState("");
  const [success, setSuccess] = useState<string | null>(null);
  const [history, setHistory] = useState<{ request: symbol; data?: History; error?: string } | null>(null);
  const [details, setDetails] = useState<RecordItem | null>(null);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [reauthError, setReauthError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await api<{ data: { items: RecordItem[] } }>("/api/v1/evidence");
    setItems(result.data.items);
    setAvailable(true);
  }, []);

  const checkAccess = useCallback(async () => {
    setLoading(true);
    setError(null);
    await load()
      .catch((err) => setError(err instanceof ApiClientError ? err.body.message : "Unable to load records."))
      .finally(() => setLoading(false));
  }, [load]);

  useEffect(() => {
    void checkAccess();
  }, [checkAccess]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const fileInput = (event.currentTarget as HTMLFormElement).elements.namedItem("file");
    setPending(true);
    setError(null);
    setSuccess(null);
    try {
      const body = new FormData();
      body.append("title", title);
      body.append("category", category);
      body.append("notes", notes);
      if (description) body.append("description", description);
      if (sourceUrl) body.append("source_url", sourceUrl);
      if (sourceReference) body.append("source_reference", sourceReference);
      if (userDate) body.append("user_provided_date", userDate);
      if (file) body.append("file", file);
      await api("/api/v1/evidence", { method: "POST", body });
      setTitle("");
      setNotes("");
      setDescription("");
      setSourceUrl("");
      setSourceReference("");
      setUserDate("");
      setFile(null);
      if (fileInput instanceof HTMLInputElement) fileInput.value = "";
      await load();
      setSuccess("Evidence record saved.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "Could not save that record.");
    } finally {
      setPending(false);
    }
  }

  async function verify(evidenceId: string, nextFile: File) {
    const body = new FormData();
    body.append("file", nextFile);
    setError(null);
    setVerifyResult(null);
    try {
      const result = await api<{ data: { matches: boolean; explanation: string; limitation: string } }>(
        `/api/v1/evidence/${evidenceId}/verify`,
        { method: "POST", body },
      );
      setVerifyId(evidenceId);
      setVerifyResult(`${result.data.explanation} ${result.data.limitation}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "Could not verify that file.");
    }
  }

  function openAction(action: SensitiveAction) {
    setPassword("");
    setNeedsPassword(false);
    setReauthError(null);
    setSuccess(null);
    setSensitiveAction(action);
  }

  async function showHistory(id: string) {
    const request = Symbol();
    setHistory({ request });
    try {
      const result = await api<{ data: History }>(`/api/v1/evidence/${id}/history`);
      setHistory((current) => current?.request === request ? { request, data: result.data } : current);
    } catch {
      setHistory((current) => current?.request === request ? { request, error: "Could not load custody history." } : current);
    }
  }

  async function confirmSensitive(event: React.FormEvent) {
    event.preventDefault();
    if (!sensitiveAction || actionPending) return;
    setActionPending(true);
    setReauthError(null);
    try {
      if (needsPassword) {
        await api("/api/v1/auth/reauthenticate", {
          method: "POST",
          body: JSON.stringify({ password }),
        });
        setPassword("");
        setNeedsPassword(false);
      }
      if (sensitiveAction.kind === "manifest") {
        const result = await api<{ data: unknown }>("/api/v1/evidence/export/manifest");
        saveDownload(new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" }), "galini-evidence-manifest.json");
      } else if (sensitiveAction.kind === "zip" || sensitiveAction.kind === "pdf") {
        const response = await apiResponse(`/api/v1/evidence/export/${sensitiveAction.kind}`, {
          method: "POST", body: JSON.stringify({ evidence_ids: sensitiveAction.ids }),
        });
        saveDownload(await response.blob(), sensitiveAction.kind === "zip" ? "galini-evidence.zip" : "galini-verification-report.pdf");
      } else if (sensitiveAction.kind === "download") {
        const response = await apiResponse(`/api/v1/evidence/${sensitiveAction.id}/download`);
        saveDownload(await response.blob(), "evidence.bin");
      } else if (sensitiveAction.kind === "delete") {
        const id = sensitiveAction.id;
        const result = await api<{ data: { file_cleanup_pending?: boolean } }>(
          `/api/v1/evidence/${id}`, { method: "DELETE" },
        );
        setSelected((current) => current.filter((value) => value !== id));
        setItems((current) => current.filter((item) => item.id !== id));
        setSuccess(result.data.file_cleanup_pending ? "Record removed. Private file cleanup is queued for retry." : "Record deleted.");
      } else if (sensitiveAction.kind === "retention") {
        const id = sensitiveAction.id;
        const date = retentionDate || null;
        await api(`/api/v1/evidence/${id}/retention`, {
          method: "PATCH", body: JSON.stringify({ retain_until: date }),
        });
        setItems((current) => current.map((item) => item.id === id ? { ...item, retain_until: date } : item));
        setSuccess(date ? "Retention date saved." : "Retention date cleared.");
      }
      if (sensitiveAction.kind !== "delete" && sensitiveAction.kind !== "retention") {
        setSuccess("Download started. Keep the exported data in a private location.");
      }
      setPassword("");
      setSensitiveAction(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.body.code === "REAUTH_REQUIRED") {
        setNeedsPassword(true);
        return;
      }
      setReauthError(err instanceof ApiClientError
        ? err.body.code === "EXPORT_VERIFICATION_FAILED"
          ? "A record could not be verified. No export was downloaded."
          : err.body.message
        : "Could not complete this action.");
    } finally {
      setActionPending(false);
    }
  }

  if (loading) return <LoadingState label="Loading evidence records" />;
  if (!available) {
    return (
      <div className="space-y-4">
        <ErrorState>{error ?? "Unable to load records."}</ErrorState>
        <Button variant="secondary" onClick={() => void checkAccess()}>Try again</Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Evidence Vault"
        title="Keep a private inventory of what you choose to save."
        description="Uploads are encrypted at rest and hashed with SHA-256. A matching hash means the bytes match. It does not prove who created a file or that content is legally admissible."
      />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={!selected.length} onClick={() => openAction({ kind: "zip", ids: selected })}>
          Export selected ZIP
        </Button>
        <Button variant="secondary" disabled={!selected.length} onClick={() => openAction({ kind: "pdf", ids: selected })}>
          Export selected PDF
        </Button>
        <Button variant="quiet" onClick={() => openAction({ kind: "manifest" })}>
          Download export manifest
        </Button>
        <p aria-live="polite" className="text-sm text-muted">{selected.length} of 20 selected</p>
      </div>
      {success ? <p role="status" className="mb-4 text-sm text-muted">{success}</p> : null}
      {error ? (
        <div className="mb-6">
          <ErrorState>{error}</ErrorState>
        </div>
      ) : null}
      <div className="grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Card>
          <h2 className="font-display text-2xl">Add a record</h2>
          <form className="mt-4 space-y-4" onSubmit={create}>
            <div>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input id="title" required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="category">Category</FieldLabel>
              <Select id="category" value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="screenshot">Screenshot</option>
                <option value="image">Image</option>
                <option value="message">Chat / message</option>
                <option value="email">Email</option>
                <option value="audio">Audio</option>
                <option value="video">Video</option>
                <option value="url">URL</option>
                <option value="account">Account identifier</option>
                <option value="note">Note</option>
                <option value="physical-reference">Physical evidence reference</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="user-date">Date you associate with this (optional)</FieldLabel>
              <Input id="user-date" type="date" value={userDate} onChange={(event) => setUserDate(event.target.value)} />
              <p className="mt-1 text-xs text-muted">This is your date, not the upload timestamp.</p>
            </div>
            <div>
              <FieldLabel htmlFor="notes">Notes</FieldLabel>
              <Textarea id="notes" maxLength={10000} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="description">Incident description (optional)</FieldLabel>
              <Textarea id="description" maxLength={10000} value={description} onChange={(event) => setDescription(event.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="source-url">Source URL (optional)</FieldLabel>
              <Input id="source-url" type="url" maxLength={500} value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="source-reference">Source reference (optional)</FieldLabel>
              <Input id="source-reference" maxLength={500} value={sourceReference} onChange={(event) => setSourceReference(event.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="file">File (optional, max 15 MB)</FieldLabel>
              <Input
                id="file"
                type="file"
                accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.csv,.json,.eml,.mp3,.wav,.m4a,.mp4,.mov,.zip"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <p className="mt-1 text-xs text-muted">Images, PDF, text, CSV, JSON, EML, MP3, WAV, M4A, MP4, MOV and ZIP.</p>
            </div>
            <PrivacyNotice>
              Do not upload anything you are not comfortable storing. Intimate images are never required.
            </PrivacyNotice>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save record"}
            </Button>
          </form>
        </Card>
        <div className="space-y-4">
          {items.length === 0 ? (
            <EmptyState title="No records yet">Add a note or file when it feels safe.</EmptyState>
          ) : (
            items.map((item) => (
              <Card key={item.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl">{item.title}</h3>
                    <p className="mt-1 text-sm text-muted">
                      {item.category}
                      {item.original_filename ? ` · ${item.original_filename}` : ""}
                    </p>
                  </div>
                  <StatusBadge>{item.sha256 ? "Hashed" : "Note only"}</StatusBadge>
                </div>
                <label className="mt-3 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.includes(item.id)}
                    disabled={selected.length >= 20 && !selected.includes(item.id)}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setSelected((current) => checked ? [...current, item.id] : current.filter((id) => id !== item.id));
                    }}
                    aria-label={`Select ${item.title} for export`}
                  />
                  Select for export
                </label>
                <p className="mt-3 break-all text-xs text-muted">
                  {item.sha256 ? "Upload time" : "Record time"}: {item.uploaded_at ?? "—"}
                  {item.user_provided_date ? ` · Your date: ${item.user_provided_date}` : ""}
                </p>
                {item.sha256 ? (
                  <p className="mt-2 break-all text-xs text-muted">SHA-256: {item.sha256}</p>
                ) : null}
                {item.sha256 ? (
                  <label className="mt-4 block text-sm">
                    Verify against a file
                    <Input
                      className="mt-2"
                      type="file"
                      onChange={(event) => {
                        const next = event.target.files?.[0];
                        if (next) void verify(item.id, next);
                      }}
                    />
                  </label>
                ) : null}
                {verifyId === item.id && verifyResult ? (
                  <p className="mt-3 text-sm leading-6 text-muted">{verifyResult}</p>
                ) : null}
                {item.retain_until ? <p className="mt-3 text-sm text-muted">Keep through {item.retain_until} (UTC)</p> : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="quiet" onClick={() => setDetails(item)} aria-label={`View details for ${item.title}`}>Details</Button>
                  {item.sha256 ? <Button variant="secondary" onClick={() => openAction({ kind: "download", id: item.id })}>Download file</Button> : null}
                  <Button variant="quiet" onClick={() => void showHistory(item.id)}>Custody history</Button>
                  <Button variant="quiet" onClick={() => {
                    setRetentionDate(item.retain_until ?? "");
                    openAction({ kind: "retention", id: item.id });
                  }}>Retention</Button>
                  <Button variant="danger" onClick={() => openAction({ kind: "delete", id: item.id })}>Delete</Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
      <Modal
        open={Boolean(sensitiveAction)}
        title={sensitiveAction ? ACTION_TITLES[sensitiveAction.kind] : ""}
        onClose={() => {
          if (actionPending) return;
          setSensitiveAction(null);
          setPassword("");
        }}
      >
        <form className="space-y-4" onSubmit={confirmSensitive}>
          <p className="text-sm text-muted">
            {sensitiveAction?.kind === "delete"
              ? "This removes access to the record and schedules any private file for removal. Previously downloaded copies and backups may remain."
              : sensitiveAction?.kind === "retention"
                ? "Keep this record through the chosen UTC date. It becomes eligible for deletion the following day. Leave the date empty to clear it."
                : "Downloads may contain sensitive information. Downloaded copies are outside Vault encryption."}
          </p>
          {sensitiveAction?.kind === "retention" ? (
            <div>
              <FieldLabel htmlFor="retain-until">Keep through (optional)</FieldLabel>
              <Input id="retain-until" type="date" value={retentionDate} onChange={(event) => setRetentionDate(event.target.value)} disabled={actionPending} />
            </div>
          ) : null}
          {needsPassword ? (
            <div>
              <FieldLabel htmlFor="reauth">Account password</FieldLabel>
              <Input
                id="reauth"
                type="password"
                autoComplete="current-password"
                autoFocus
                required
                disabled={actionPending}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          ) : null}
          {reauthError ? <ErrorState>{reauthError}</ErrorState> : null}
          <Button type="submit" variant={sensitiveAction?.kind === "delete" ? "danger" : "primary"} disabled={actionPending}>
            {actionPending ? "Working…" : sensitiveAction ? ACTION_TITLES[sensitiveAction.kind] : "Confirm"}
          </Button>
        </form>
      </Modal>
      <Modal open={Boolean(details)} title="Evidence details" onClose={() => setDetails(null)}>
        {details ? (
          <dl className="max-h-[60vh] space-y-3 overflow-auto break-words text-sm">
            {[
              ["Title", details.title], ["Category", details.category],
              ["Incident date", details.user_provided_date], ["Incident description", details.description],
              ["Notes", details.notes], ["Source URL", details.source_url],
              ["Source reference", details.source_reference],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="font-semibold">{label}</dt>
                <dd className="whitespace-pre-wrap text-muted">{value || "—"}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Modal>
      <Modal open={Boolean(history)} title="Custody history" onClose={() => setHistory(null)}>
        {history?.error ? <ErrorState>{history.error}</ErrorState> : null}
        {history && !history.error && !history.data ? <LoadingState label="Loading custody history" /> : null}
        {history?.data ? (
          <div className="max-h-[60vh] space-y-3 overflow-auto text-sm">
            <p>{history.data.audit_verification.valid ? "The account’s audit chain passed verification." : "The audit chain could not be verified."}</p>
            <p>{history.data.audit_verification.checkpoint_verified === true ? "The checkpoint passed verification." : history.data.audit_verification.checkpoint_verified === false ? "Checkpoint verification failed." : "No verified checkpoint is available."}</p>
            <p>{history.data.custody_start_system_recorded_at_utc ? `Recorded custody began ${history.data.custody_start_system_recorded_at_utc}.` : "No verified upload is available to establish custody."}</p>
            <ul className="divide-y divide-border">
              {history.data.events.map((entry) => (
                <li className="py-2" key={entry.event_id}>
                  <p className="capitalize">{entry.event_type.replaceAll("_", " ")} · {entry.operation_result}</p>
                  <time dateTime={entry.system_recorded_at_utc}>{entry.system_recorded_at_utc}</time>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
