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

const utcFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
});

function Timestamp({ value }: { value: string }) {
  return <time dateTime={value} title={value}>{utcFormat.format(new Date(value))} UTC</time>;
}

const fileInputStyle = "file:mr-2 file:rounded-control file:border-0 file:bg-brand-soft file:px-2 file:py-1.5 file:text-sm file:font-medium file:text-brand";

type Verification = {
  status: "checking" | "matched" | "mismatch" | "unavailable";
  message?: string;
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
  const [verification, setVerification] = useState<Record<string, Verification>>({});
  const [copyStatus, setCopyStatus] = useState<Record<string, string>>({});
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
    setVerification((current) => ({ ...current, [evidenceId]: { status: "checking" } }));
    try {
      const result = await api<{ data: { matches: boolean; explanation: string; limitation: string } }>(
        `/api/v1/evidence/${evidenceId}/verify`,
        { method: "POST", body },
      );
      setVerification((current) => ({
        ...current,
        [evidenceId]: {
          status: result.data.matches ? "matched" : "mismatch",
          message: result.data.explanation,
        },
      }));
    } catch (err) {
      setVerification((current) => ({
        ...current,
        [evidenceId]: {
          status: "unavailable",
          message: err instanceof ApiClientError ? err.body.message : "Could not verify that file.",
        },
      }));
    }
  }

  async function copyHash(id: string, hash: string) {
    let message = "Hash copied.";
    try {
      await navigator.clipboard.writeText(hash);
    } catch {
      message = "Copy unavailable. Select the hash and copy it manually.";
    }
    setCopyStatus((current) => ({ ...current, [id]: message }));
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
    <div className="max-w-5xl">
      <PageHeader
        eyebrow="Evidence Vault"
        title="Preserve what you choose to keep"
        description="Save encrypted files or notes, check original-file integrity, and review how your records have been handled."
      />
      <nav aria-label="Vault tasks" className="mb-5 flex flex-wrap gap-2">
        <a className="inline-flex min-h-control items-center rounded-control bg-brand px-4 text-sm font-medium text-on-action hover:bg-brand-hover" href="#add-record">Add evidence</a>
        <a className="inline-flex min-h-control items-center rounded-control border border-control bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-subtle" href="#review-records">Review and export</a>
      </nav>
      {success ? <p role="status" className="mb-4 rounded-control bg-success-soft px-4 py-3 text-sm text-success">{success}</p> : null}
      {error ? <div className="mb-5"><ErrorState>{error}</ErrorState></div> : null}
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
        <section id="add-record" tabIndex={-1} className="min-w-0 rounded-card border border-line bg-surface p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Add a record</h2>
          <p className="mt-1 text-sm leading-6 text-muted">Add a file, a written record, or both. Dates and sources can be added below if you know them.</p>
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
              <FieldLabel htmlFor="file">File (optional, max 15 MB)</FieldLabel>
              <Input id="file" name="file" className={fileInputStyle} type="file"
                accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.csv,.json,.eml,.mp3,.wav,.m4a,.mp4,.mov,.zip"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
              <p className="mt-1 text-xs text-muted">Images, PDF, text, CSV, JSON, EML, MP3, WAV, M4A, MP4, MOV and ZIP.</p>
            </div>
            <div>
              <FieldLabel htmlFor="notes">Notes</FieldLabel>
              <Textarea id="notes" rows={3} maxLength={10000} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            <details className="space-y-3 border-y border-line py-1">
              <summary className="min-h-control cursor-pointer py-3 text-sm font-semibold text-brand">Optional incident and source details</summary>
              <div>
                <FieldLabel htmlFor="user-date">Date you associate with this</FieldLabel>
                <Input id="user-date" type="date" value={userDate} onChange={(event) => setUserDate(event.target.value)} />
                <p className="mt-1 text-xs text-muted">Galini records the upload time separately in UTC.</p>
              </div>
              <div>
                <FieldLabel htmlFor="description">Incident description</FieldLabel>
                <Textarea id="description" maxLength={10000} value={description} onChange={(event) => setDescription(event.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="source-url">Source URL</FieldLabel>
                <Input id="source-url" type="url" maxLength={500} value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} />
              </div>
              <div className="pb-3">
                <FieldLabel htmlFor="source-reference">Source reference</FieldLabel>
                <Input id="source-reference" maxLength={500} value={sourceReference} onChange={(event) => setSourceReference(event.target.value)} />
              </div>
            </details>
            <PrivacyNotice>Do not upload anything you are not comfortable storing. Intimate images are never required.</PrivacyNotice>
            <Button type="submit" loading={pending}>Save record</Button>
          </form>
        </section>
        <section id="review-records" tabIndex={-1} className="min-w-0 space-y-4">
          <h2 className="text-lg font-semibold">Stored evidence</h2>
          <p className="text-sm leading-6 text-muted">File verification compares bytes. Custody history checks the record of Vault actions. Neither establishes authenticity, authorship, or legal admissibility.</p>
          <div aria-label="Evidence export controls" role="group" className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface-subtle p-3">
        <p aria-live="polite" className="basis-full text-sm font-medium">{selected.length} selected, up to 20</p>
        <Button variant="secondary" disabled={!selected.length} onClick={() => openAction({ kind: "zip", ids: selected })}>
          Export selected ZIP
        </Button>
        <Button variant="secondary" disabled={!selected.length} onClick={() => openAction({ kind: "pdf", ids: selected })}>
          Export selected PDF
        </Button>
        <Button variant="quiet" onClick={() => openAction({ kind: "manifest" })}>
          Download export manifest
        </Button>
        {selected.length ? <Button variant="quiet" onClick={() => setSelected([])}>Clear selection</Button> : null}
      </div>
        <div className="space-y-4">
          {items.length === 0 ? (
            <EmptyState title="No records yet">Add a note or file when it feels safe.</EmptyState>
          ) : (
            items.map((item) => {
              const checked = selected.includes(item.id);
              const result = verification[item.id];
              const hash = item.sha256;
              const statusLabel = result ? {
                checking: "Checking file…", matched: "Hash match", mismatch: "Hash mismatch", unavailable: "Verification unavailable",
              }[result.status] : null;
              return (
                <Card key={item.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <h3 className="font-display text-xl">{item.title}</h3>
                      <p className="mt-1 text-sm text-muted">
                        {item.category}
                        {item.original_filename ? ` · ${item.original_filename}` : ""}
                      </p>
                    </div>
                    <StatusBadge>{item.sha256 ? "File record" : "Text record"}</StatusBadge>
                  </div>
                    <label className="mt-2 flex min-h-control items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 shrink-0 accent-brand"
                      checked={checked}
                      disabled={selected.length >= 20 && !checked}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setSelected((current) => checked ? [...current, item.id] : current.filter((id) => id !== item.id));
                      }}
                      aria-label={`Select ${item.title} for export`}
                    />
                    Select for export
                  </label>
                  <p className="mt-3 break-all text-xs text-muted">
                    {item.sha256 ? "Uploaded" : "Recorded"}: {item.uploaded_at ? <Timestamp value={item.uploaded_at} /> : "—"}
                    {item.user_provided_date ? ` · Your date: ${item.user_provided_date}` : ""}
                  </p>
                  {hash ? (
                    <details className="mt-3 rounded-control border border-line bg-surface-subtle px-3">
                      <summary className="min-h-control cursor-pointer py-3 text-sm font-medium text-brand">Original-file SHA-256 hash</summary>
                      <code className="my-2 block break-all text-xs">{hash}</code>
                      <Button variant="quiet" onClick={() => void copyHash(item.id, hash)}>Copy hash</Button>
                      <p role="status" className="text-xs text-muted">{copyStatus[item.id]}</p>
                    </details>
                  ) : null}
                  {item.sha256 ? (
                    <label className="mt-4 block text-sm">
                      Verify against a file
                      <Input
                        className={`mt-2 ${fileInputStyle}`}
                        type="file"
                        disabled={result?.status === "checking"}
                        onChange={(event) => {
                          const next = event.target.files?.[0];
                          event.target.value = "";
                          if (next) void verify(item.id, next);
                        }}
                      />
                    </label>
                  ) : null}
                  {result ? (
                    <div role="status" className={`mt-3 rounded-control px-3 py-2 text-sm ${result.status === "mismatch" || result.status === "unavailable" ? "bg-danger-soft text-danger" : result.status === "matched" ? "bg-success-soft text-success" : "bg-surface-subtle text-ink"}`}>
                      <p className="font-semibold">{statusLabel}</p>
                      {result.message ? <p>{result.message}</p> : null}
                    </div>
                  ) : null}
                  <p className="mt-3 text-sm text-muted">{item.retain_until ? `Keep through ${item.retain_until} (UTC)` : "No retention date set."}</p>
                  <div role="group" aria-label="Evidence actions" className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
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
              );
            })
          )}
        </div>
        </section>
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
            <div className="rounded-control border border-line bg-surface-subtle p-3">
              <p id="reauth-help" className="mb-2 text-sm text-muted">Confirm your account password to continue this Vault action.</p>
              <FieldLabel htmlFor="reauth">Account password</FieldLabel>
              <Input
                id="reauth"
                type="password"
                autoComplete="current-password"
                autoFocus
                aria-describedby="reauth-help"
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
          <div className="space-y-4 text-sm">
            <p className="text-muted">These checks cover how the record was handled in Galini. Original-file verification is separate.</p>
            <dl className="grid gap-3 rounded-control border border-line bg-surface-subtle p-3 sm:grid-cols-2">
              <div><dt className="font-medium">Audit chain</dt><dd className="mt-1"><StatusBadge tone={history.data.audit_verification.valid ? "success" : "warning"}>{history.data.audit_verification.valid ? "Verified" : "Verification unavailable or failed"}</StatusBadge></dd></div>
              <div><dt className="font-medium">Checkpoint</dt><dd className="mt-1">
                {history.data.audit_verification.checkpoint_verified === true ? "Verified" : history.data.audit_verification.checkpoint_verified === false ? "Verification failed" : "No verified checkpoint"}
              </dd></div>
              <div className="sm:col-span-2"><dt className="font-medium">Recorded custody began</dt><dd className="mt-1 text-muted">
                {history.data.custody_start_system_recorded_at_utc ? <Timestamp value={history.data.custody_start_system_recorded_at_utc} /> : "No verified upload available"}
              </dd></div>
            </dl>
            <h3 className="font-semibold">Custody events</h3>
            {history.data.events.length === 0 && <p className="text-muted">No custody events are available.</p>}
            <ol className="divide-y divide-line">
              {history.data.events.map((entry) => (
                <li className="py-3" key={entry.event_id}>
                  <p className="capitalize font-medium">{entry.event_type.replaceAll("_", " ")} · {entry.operation_result}</p>
                  <p className="mt-1 text-muted"><Timestamp value={entry.system_recorded_at_utc} /></p>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
