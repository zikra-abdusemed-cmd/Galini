"use client";

import { Button } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/FeatureLayout";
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
import { errorText, locale, useI18n, type Key } from "@/lib/i18n";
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
  source?: string | null;
};

type SensitiveAction =
  | { kind: "zip" | "pdf"; ids: string[] }
  | { kind: "manifest" }
  | { kind: "download" | "delete" | "retention" | "telegram"; id: string };

type TelegramStatus = { configured: boolean; linked: boolean; bot_username?: string; media_ttl_seconds?: number };

function telegramTtl(status: TelegramStatus | null, t: ReturnType<typeof useI18n>["t"]): string {
  const seconds = status?.media_ttl_seconds ?? 300;
  return seconds % 60 === 0 ? t("ev.tg.minutes", { n: seconds / 60 }) : t("ev.tg.seconds", { n: seconds });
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

const ACTION_TITLES: Record<SensitiveAction["kind"], Key> = {
  zip: "ev.act.zip",
  pdf: "ev.act.pdf",
  manifest: "ev.act.manifest",
  download: "ev.act.download",
  telegram: "ev.act.telegram",
  delete: "ev.act.delete",
  retention: "ev.act.retention",
};

const CATEGORIES = [
  "screenshot", "image", "message", "email", "audio", "video", "url", "account", "note", "physical-reference",
] as const;

/** Translated label for a value sent by the API, or the value itself if it has no translation yet. */
function labelFor(prefix: string, value: string, t: ReturnType<typeof useI18n>["t"]): string {
  const key = `${prefix}.${value}` as Key;
  const label = t(key);
  return label === key ? value.replaceAll("_", " ") : label;
}

const categoryLabel = (category: string, t: ReturnType<typeof useI18n>["t"]) => labelFor("ev.cat", category, t);

/** Records saved by the Telegram bot; older ones predate the `source` field but carry the bot's note. */
function fromTelegram(item: RecordItem): boolean {
  return item.source === "telegram" || item.notes === "Received via the Galini Telegram bot.";
}

function Timestamp({ value }: { value: string }) {
  const { lang } = useI18n();
  const formatted = new Intl.DateTimeFormat(locale(lang), { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })
    .format(new Date(value));
  return <time dateTime={value} title={value}>{formatted} UTC</time>;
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

function EvidencePageContent() {
  const { t } = useI18n();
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
      .catch((err) => setError(errorText(err, t)))
      .finally(() => setLoading(false));
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void checkAccess();
  }, [checkAccess]);

  // Files sent to the Telegram bot are saved while this page may already be open in another tab or
  // app. Reload the list when the person comes back, rather than polling (each load is a logged access).
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try { await load(); } catch { /* keep the current list; the next visit retries */ } finally { setRefreshing(false); }
  }, [load]);
  useEffect(() => {
    let last = Date.now();
    const onReturn = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 5000) return;
      last = Date.now();
      void refresh();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [refresh]);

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
      setSuccess(t("ev.saved"));
    } catch (err) {
      setError(errorText(err, t));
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
          message: t(result.data.matches ? "ev.v.matchedBody" : "ev.v.mismatchBody"),
        },
      }));
    } catch (err) {
      setVerification((current) => ({
        ...current,
        [evidenceId]: {
          status: "unavailable",
          message: errorText(err, t),
        },
      }));
    }
  }

  async function copyHash(id: string, hash: string) {
    let message = t("ev.copied");
    try {
      await navigator.clipboard.writeText(hash);
    } catch {
      message = t("ev.copyFailed");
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
      setHistory((current) => current?.request === request ? { request, error: t("ev.h.failed") } : current);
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
        setSuccess(t("ev.tg.sent", { ttl: telegramTtl(telegram, t) }));
      } else if (sensitiveAction.kind === "delete") {
        const id = sensitiveAction.id;
        const result = await api<{ data: { file_cleanup_pending?: boolean } }>(
          `/api/v1/evidence/${id}`, { method: "DELETE" },
        );
        setSelected((current) => current.filter((value) => value !== id));
        setItems((current) => current.filter((item) => item.id !== id));
        setSuccess(t(result.data.file_cleanup_pending ? "ev.deletedPending" : "ev.deleted"));
      } else if (sensitiveAction.kind === "retention") {
        const id = sensitiveAction.id;
        const date = retentionDate || null;
        await api(`/api/v1/evidence/${id}/retention`, {
          method: "PATCH", body: JSON.stringify({ retain_until: date }),
        });
        setItems((current) => current.map((item) => item.id === id ? { ...item, retain_until: date } : item));
        setSuccess(t(date ? "ev.retentionSaved" : "ev.retentionCleared"));
      }
      if (sensitiveAction.kind !== "delete" && sensitiveAction.kind !== "retention" && sensitiveAction.kind !== "telegram") {
        setSuccess(t("ev.downloadStarted"));
      }
      setPassword("");
      setSensitiveAction(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.body.code === "REAUTH_REQUIRED") {
        setNeedsPassword(true);
        return;
      }
      setReauthError(errorText(err, t));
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
      setError(errorText(err, t));
    }
  }

  async function unlinkTelegram() {
    setError(null);
    try {
      await api("/api/v1/telegram/unlink", { method: "POST" });
      setTelegram((current) => (current ? { ...current, linked: false } : current));
      setTelegramCode(null);
      setSuccess(t("ev.tg.disconnected"));
    } catch (err) {
      setError(errorText(err, t));
    }
  }

  if (loading) return <LoadingState label={t("ev.loading")} />;
  if (!available) {
    return (
      <div className="space-y-4">
        <ErrorState>{error ?? t("ev.loadFailed")}</ErrorState>
        <Button variant="secondary" onClick={() => void checkAccess()}>{t("ui.tryAgain")}</Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader eyebrow={t("nav.evidence")} title={t("ev.title")} description={t("ev.description")} />
      <div aria-label={t("ev.exportControls")} role="group" className="mb-6 flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={!selected.length} onClick={() => openAction({ kind: "zip", ids: selected })}>
          {t("ev.exportZip")}
        </Button>
        <Button variant="secondary" disabled={!selected.length} onClick={() => openAction({ kind: "pdf", ids: selected })}>
          {t("ev.exportPdf")}
        </Button>
        <Button variant="quiet" onClick={() => openAction({ kind: "manifest" })}>
          {t("ev.manifest")}
        </Button>
        <p aria-live="polite" className="text-sm text-muted">{t("ev.selected", { n: selected.length })}</p>
        {selected.length ? <Button variant="quiet" onClick={() => setSelected([])}>{t("ev.clearSelection")}</Button> : null}
        <Button variant="quiet" onClick={() => void refresh()} disabled={refreshing}>{t("ev.refresh")}</Button>
      </div>
      {telegram?.configured ? (
        <Card className="mb-6">
          <h2 className="font-semibold">{t("ev.tg.title")}</h2>
          <p className="mt-1 text-sm text-muted">{t(telegram.linked ? "ev.tg.linked" : "ev.tg.notLinked")} {t("ev.tg.removal", { ttl: telegramTtl(telegram, t) })}</p>
          {telegramCode ? (
            <div className="mt-3 space-y-2 text-sm">
              <p>{t("ev.tg.codeIntro")}</p>
              {telegramCode.deep_link ? <a className="text-pink-700 underline" href={telegramCode.deep_link} target="_blank" rel="noreferrer">{t("ev.tg.open")}</a> : null}
              <code className="block break-all rounded bg-beige-50 p-3">/link {telegramCode.code}</code>
              <Button variant="quiet" onClick={() => {
                void api<{ data: TelegramStatus }>("/api/v1/telegram/status")
                  .then((status) => { setTelegram(status.data); if (status.data.linked) setTelegramCode(null); });
              }}>{t("ev.tg.refresh")}</Button>
              <Button variant="quiet" onClick={() => setTelegramCode(null)}>{t("ev.tg.hide")}</Button>
            </div>
          ) : null}
          <Button className="mt-3" variant="secondary" onClick={() => void linkTelegram()}>{t(telegram.linked ? "ev.tg.relink" : "ev.tg.link")}</Button>
          {telegram.linked ? <Button className="mt-3 ml-2" variant="quiet" onClick={() => void unlinkTelegram()}>{t("ev.tg.disconnect")}</Button> : null}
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
          <h2 className="font-display text-2xl">{t("ev.add")}</h2>
          <form className="mt-4 space-y-4" onSubmit={create}>
            <div>
              <FieldLabel htmlFor="title">{t("ev.f.title")}</FieldLabel>
              <Input id="title" required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="category">{t("ev.f.category")}</FieldLabel>
                <Select id="category" value={category} onChange={(event) => setCategory(event.target.value)}>
                  {CATEGORIES.map((value) => <option key={value} value={value}>{categoryLabel(value, t)}</option>)}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="user-date">{t("ev.f.userDate")}</FieldLabel>
                <Input id="user-date" type="date" value={userDate} onChange={(event) => setUserDate(event.target.value)} />
                <p className="mt-1 text-xs text-muted">{t("ev.f.userDateHint")}</p>
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="notes">{t("ev.f.notes")}</FieldLabel>
              <Textarea id="notes" maxLength={10000} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            <details className="space-y-4 rounded-2xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-medium">{t("ev.f.details")}</summary>
              <div>
                <FieldLabel htmlFor="description">{t("ev.f.description")}</FieldLabel>
                <Textarea id="description" maxLength={10000} value={description} onChange={(event) => setDescription(event.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="source-url">{t("ev.f.sourceUrl")}</FieldLabel>
                <Input id="source-url" type="url" maxLength={500} value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="source-reference">{t("ev.f.sourceRef")}</FieldLabel>
                <Input id="source-reference" maxLength={500} value={sourceReference} onChange={(event) => setSourceReference(event.target.value)} />
              </div>
            </details>
            <div>
              <FieldLabel htmlFor="file">{t("ev.f.file")}</FieldLabel>
              <Input
                id="file"
                className={fileInputStyle}
                type="file"
                accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.csv,.json,.eml,.mp3,.wav,.m4a,.mp4,.mov,.zip"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <p className="mt-1 text-xs text-muted">{t("ev.f.fileHint")}</p>
            </div>
            <PrivacyNotice>{t("ev.f.privacy")}</PrivacyNotice>
            <Button type="submit" disabled={pending}>
              {pending ? t("ev.f.saving") : t("ev.f.save")}
            </Button>
          </form>
        </Card>
        <div className="space-y-4">
          {items.length === 0 ? (
            <EmptyState title={t("ev.emptyTitle")}>{t("ev.emptyBody")}</EmptyState>
          ) : (
            items.map((item) => {
              const checked = selected.includes(item.id);
              const result = verification[item.id];
              const hash = item.sha256;
              const statusLabel = result ? t(`ev.v.${result.status}` as Key) : null;
              return (
                <Card key={item.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <h3 className="font-display text-xl">{item.title}</h3>
                      <p className="mt-1 text-sm text-muted">
                        {categoryLabel(item.category, t)}
                        {item.original_filename ? ` · ${item.original_filename}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {fromTelegram(item) ? <StatusBadge tone="success">{t("ev.badge.telegram")}</StatusBadge> : null}
                      <StatusBadge>{t(item.sha256 ? "ev.badge.file" : "ev.badge.text")}</StatusBadge>
                    </div>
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
                      aria-label={t("ev.selectAria", { title: item.title })}
                    />
                    {t("ev.selectFor")}
                  </label>
                  <p className="mt-3 break-all text-xs text-muted">
                    {t(item.sha256 ? "ev.uploaded" : "ev.recorded")}: {item.uploaded_at ? <Timestamp value={item.uploaded_at} /> : "—"}
                    {item.user_provided_date ? ` · ${t("ev.yourDate", { date: item.user_provided_date })}` : ""}
                  </p>
                  {hash ? (
                    <details className="mt-3 rounded-2xl border border-border px-4 py-2">
                      <summary className="cursor-pointer py-1 text-sm font-medium">{t("ev.hash")}</summary>
                      <code className="my-2 block break-all text-xs">{hash}</code>
                      <Button variant="quiet" onClick={() => void copyHash(item.id, hash)}>{t("ev.copyHash")}</Button>
                      <p role="status" className="text-xs text-muted">{copyStatus[item.id]}</p>
                    </details>
                  ) : null}
                  {item.sha256 ? (
                    <label className="mt-4 block text-sm">
                      {t("ev.verifyAgainst")}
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
                  {item.retain_until ? <p className="mt-3 text-sm text-muted">{t("ev.keepThrough", { date: item.retain_until })}</p> : null}
                  <div role="group" aria-label={t("ev.actions")} className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                    <Button variant="quiet" onClick={() => setDetails(item)} aria-label={t("ev.detailsAria", { title: item.title })}>{t("ev.details")}</Button>
                    {item.sha256 ? <Button variant="secondary" onClick={() => openAction({ kind: "download", id: item.id })}>{t("ev.download")}</Button> : null}
                    {item.sha256 && telegram?.configured && telegram.linked ? <Button variant="secondary" onClick={() => openAction({ kind: "telegram", id: item.id })}>{t("ev.sendTelegram")}</Button> : null}
                    <Button variant="quiet" onClick={() => void showHistory(item.id)}>{t("ev.history")}</Button>
                    <Button variant="quiet" onClick={() => {
                      setRetentionDate(item.retain_until ?? "");
                      openAction({ kind: "retention", id: item.id });
                    }}>{t("ev.retention")}</Button>
                    <Button variant="danger" onClick={() => openAction({ kind: "delete", id: item.id })}>{t("ev.delete")}</Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>
      <Modal
        open={Boolean(sensitiveAction)}
        title={sensitiveAction ? t(ACTION_TITLES[sensitiveAction.kind]) : ""}
        onClose={() => {
          if (actionPending) return;
          setSensitiveAction(null);
          setPassword("");
        }}
      >
        <form className="space-y-4" onSubmit={confirmSensitive}>
          <p className="text-sm text-muted">
            {sensitiveAction?.kind === "telegram"
              ? t("ev.m.telegram", { ttl: telegramTtl(telegram, t) })
              : sensitiveAction?.kind === "delete"
              ? t("ev.m.delete")
              : sensitiveAction?.kind === "retention"
                ? t("ev.m.retention")
                : t("ev.m.download")}
          </p>
          {sensitiveAction?.kind === "retention" ? (
            <div>
              <FieldLabel htmlFor="retain-until">{t("ev.m.keepThrough")}</FieldLabel>
              <Input id="retain-until" type="date" value={retentionDate} onChange={(event) => setRetentionDate(event.target.value)} disabled={actionPending} />
            </div>
          ) : null}
          {needsPassword ? (
            <div>
              <FieldLabel htmlFor="reauth">{t("ev.m.password")}</FieldLabel>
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
            {actionPending ? t("ui.working") : sensitiveAction ? t(ACTION_TITLES[sensitiveAction.kind]) : t("ui.confirm")}
          </Button>
        </form>
      </Modal>
      <Modal open={Boolean(details)} title={t("ev.d.title")} onClose={() => setDetails(null)}>
        {details ? (
          <dl className="max-h-[60vh] space-y-3 overflow-auto break-words text-sm">
            {[
              [t("ev.f.title"), details.title], [t("ev.f.category"), categoryLabel(details.category, t)],
              [t("ev.d.incidentDate"), details.user_provided_date], [t("ev.d.description"), details.description],
              [t("ev.f.notes"), details.notes], [t("ev.d.sourceUrl"), details.source_url],
              [t("ev.d.sourceRef"), details.source_reference],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="font-semibold">{label}</dt>
                <dd className="whitespace-pre-wrap text-muted">{value || "—"}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Modal>
      <Modal open={Boolean(history)} title={t("ev.history")} onClose={() => setHistory(null)}>
        {history?.error ? <ErrorState>{history.error}</ErrorState> : null}
        {history && !history.error && !history.data ? <LoadingState label={t("ev.h.loading")} /> : null}
        {history?.data ? (
          <div className="max-h-[60vh] space-y-3 overflow-auto text-sm">
            <p>{t(history.data.audit_verification.valid ? "ev.h.chainOk" : "ev.h.chainBad")}</p>
            <p>{t(history.data.audit_verification.checkpoint_verified === true ? "ev.h.cpOk" : history.data.audit_verification.checkpoint_verified === false ? "ev.h.cpBad" : "ev.h.cpNone")}</p>
            <p>{history.data.custody_start_system_recorded_at_utc ? t("ev.h.custodyStart", { date: history.data.custody_start_system_recorded_at_utc }) : t("ev.h.noCustody")}</p>
            <ul className="divide-y divide-border">
              {history.data.events.map((entry) => (
                <li className="py-2" key={entry.event_id}>
                  <p>{labelFor("ev.e", entry.event_type, t)} · {labelFor("ev.r", entry.operation_result, t)}</p>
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

export default function EvidencePage() {
  return <PageContainer><EvidencePageContent /></PageContainer>;
}
