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
  | { kind: "download" | "delete" | "retention" | "telegram"; id: string };

type TelegramStatus = { configured: boolean; linked: boolean; bot_username?: string; media_ttl_seconds?: number };

function telegramTtl(status: TelegramStatus | null): string {
  const seconds = status?.media_ttl_seconds ?? 300;
  if (seconds % 60 === 0) {
    const minutes = seconds / 60;
    return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  }
  return `${seconds} seconds`;
}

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
  telegram: "Send to my Telegram chat",
  delete: "Delete record",
  retention: "Save retention preference",
};

const utcFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
});

function Timestamp({ value }: { value: string }) {
  return <time dateTime={value} title={value}>{utcFormat.format(new Date(value))} UTC</time>;
}

const fileInputStyle = "file:mr-3 file:rounded-full file:border-0 file:bg-pink-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-pink-600";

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
  const [telegram, setTelegram] = useState<TelegramStatus | null>(null);
  const [telegramCode, setTelegramCode] = useState<{ code: string; deep_link?: string } | null>(null);

  const load = useCallback(async () => {
    const result = await api<{ data: { items: RecordItem[] } }>("/api/v1/evidence");
    setItems(result.data.items);
    setAvailable(true);
    void api<{ data: TelegramStatus }>("/api/v1/telegram/status")
      .then((status) => setTelegram(status.data)).catch(() => setTelegram(null));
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
      } else if (sensitiveAction.kind === "telegram") {
        await api("/api/v1/telegram/send", {
          method: "POST", body: JSON.stringify({ evidence_id: sensitiveAction.id }),
        });
        setSuccess(`Evidence file sent to your linked Telegram chat. It will be removed from the chat after ${telegramTtl(telegram)}.`);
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
      if (sensitiveAction.kind !== "delete" && sensitiveAction.kind !== "retention" && sensitiveAction.kind !== "telegram") {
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

  async function linkTelegram() {
    setError(null);
    try {
      const result = await api<{ data: { code: string; deep_link?: string } }>("/api/v1/telegram/link-code", { method: "POST" });
      setTelegramCode(result.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "Could not prepare Telegram linking.");
    }
  }

  async function unlinkTelegram() {
    setError(null);
    try {
      await api("/api/v1/telegram/unlink", { method: "POST" });
      setTelegram((current) => (current ? { ...current, linked: false } : current));
      setTelegramCode(null);
      setSuccess("Telegram chat disconnected.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "Could not disconnect Telegram.");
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
      <div aria-label="Evidence export controls" role="group" className="mb-6 flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={!selected.length} onClick={() => openAction({ kind: "zip", ids: selected })}>
          Export selected ZIP
        </Button>
        <Button variant="secondary" disabled={!selected.length} onClick={() => openAction({ kind: "pdf", ids: selected })}>
          Export selected PDF
        </Button>
        <Button variant="quiet" onClick={() => openAction({ kind: "manifest" })}>
          Download export manifest
        </Button>
        <p aria-live="polite" className="text-sm text-muted">{selected.length} selected, up to 20</p>
        {selected.length ? <Button variant="quiet" onClick={() => setSelected([])}>Clear selection</Button> : null}
      </div>
      {telegram?.configured ? (
        <Card className="mb-6">
          <h2 className="font-semibold">Telegram delivery</h2>
          <p className="mt-1 text-sm text-muted">{telegram.linked ? "Your private Telegram chat is linked." : "Link your own private chat with the Galini bot before sending evidence."} Files you send to the bot, and files Galini sends you there, are removed from the Telegram chat after {telegramTtl(telegram)}. Galini keeps its encrypted copy.</p>
          {telegramCode ? (
            <div className="mt-3 space-y-2 text-sm">
              <p>Within 10 minutes, open the bot and tap <strong>Start</strong>. If the link does not open Telegram, send this one-time code to the bot instead:</p>
              {telegramCode.deep_link ? <a className="text-pink-700 underline" href={telegramCode.deep_link} target="_blank" rel="noreferrer">Open Galini bot and link this chat</a> : null}
              <code className="block break-all rounded bg-beige-50 p-3">/link {telegramCode.code}</code>
              <Button variant="quiet" onClick={() => {
                void api<{ data: TelegramStatus }>("/api/v1/telegram/status")
                  .then((status) => { setTelegram(status.data); if (status.data.linked) setTelegramCode(null); });
              }}>I sent it — refresh link status</Button>
              <Button variant="quiet" onClick={() => setTelegramCode(null)}>Hide code</Button>
            </div>
          ) : null}
          <Button className="mt-3" variant="secondary" onClick={() => void linkTelegram()}>{telegram.linked ? "Relink Telegram chat" : "Link my Telegram chat"}</Button>
          {telegram.linked ? <Button className="mt-3 ml-2" variant="quiet" onClick={() => void unlinkTelegram()}>Disconnect Telegram</Button> : null}
        </Card>
      ) : null}
      {success ? <p role="status" className="mb-4 text-sm text-muted">{success}</p> : null}
      {error ? (
        <div className="mb-6">
          <ErrorState>{error}</ErrorState>
        </div>
      ) : null}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(380px,0.95fr)_minmax(0,1.2fr)]">
        <Card>
          <h2 className="font-display text-2xl">Add a record</h2>
          <form className="mt-4 space-y-4" onSubmit={create}>
            <div>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input id="title" required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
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
            </div>
            <div>
              <FieldLabel htmlFor="notes">Notes</FieldLabel>
              <Textarea id="notes" maxLength={10000} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            <details className="space-y-4 rounded-2xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-medium">Incident and source details</summary>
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
            </details>
            <div>
              <FieldLabel htmlFor="file">File (optional, max 15 MB)</FieldLabel>
              <Input
                id="file"
                className={fileInputStyle}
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
                  <label className="mt-3 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="accent-pink-600"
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
                    <details className="mt-3 rounded-2xl border border-border px-4 py-2">
                      <summary className="cursor-pointer py-1 text-sm font-medium">SHA-256 hash</summary>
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
                    <div role="status" className={`mt-3 rounded-xl px-3 py-2 text-sm ${result.status === "mismatch" || result.status === "unavailable" ? "bg-pink-50 text-danger" : "bg-beige-50 text-text"}`}>
                      <p className="font-semibold">{statusLabel}</p>
                      {result.message ? <p>{result.message}</p> : null}
                    </div>
                  ) : null}
                  {item.retain_until ? <p className="mt-3 text-sm text-muted">Keep through {item.retain_until} (UTC)</p> : null}
                  <div role="group" aria-label="Evidence actions" className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                    <Button variant="quiet" onClick={() => setDetails(item)} aria-label={`View details for ${item.title}`}>Details</Button>
                    {item.sha256 ? <Button variant="secondary" onClick={() => openAction({ kind: "download", id: item.id })}>Download file</Button> : null}
                    {item.sha256 && telegram?.configured && telegram.linked ? <Button variant="secondary" onClick={() => openAction({ kind: "telegram", id: item.id })}>Send to Telegram</Button> : null}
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
            {sensitiveAction?.kind === "telegram"
              ? `This sends a decrypted copy of the selected file to your linked private Telegram chat. Galini removes it from the chat after ${telegramTtl(telegram)}; Telegram’s own storage and deletion controls also apply.`
              : sensitiveAction?.kind === "delete"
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
                  <Timestamp value={entry.system_recorded_at_utc} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
