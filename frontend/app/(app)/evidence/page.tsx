"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmAction } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  PrivacyNotice,
  StatusBadge,
} from "@/components/ui/Feedback";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/Input";
import { api, ApiClientError } from "@/lib/api";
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
};

export default function EvidencePage() {
  const [items, setItems] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("screenshot");
  const [notes, setNotes] = useState("");
  const [userDate, setUserDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [verifyId, setVerifyId] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [sensitiveAction, setSensitiveAction] = useState<"export" | "delete" | null>(null);
  const [password, setPassword] = useState("");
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
    setPending(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("title", title);
      body.append("category", category);
      body.append("notes", notes);
      if (userDate) body.append("user_provided_date", userDate);
      if (file) body.append("file", file);
      await api("/api/v1/evidence", { method: "POST", body });
      setTitle("");
      setNotes("");
      setUserDate("");
      setFile(null);
      await load();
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

  async function confirmSensitive() {
    setReauthError(null);
    try {
      await api("/api/v1/auth/reauthenticate", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      if (sensitiveAction === "export") {
        const result = await api<{ data: unknown }>("/api/v1/evidence/export/manifest");
        const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "galini-evidence-manifest.json";
        anchor.click();
        URL.revokeObjectURL(url);
      } else if (sensitiveAction === "delete" && deleteId) {
        await api(`/api/v1/evidence/${deleteId}`, { method: "DELETE" });
        setDeleteId(null);
        await load();
      }
      setPassword("");
      setSensitiveAction(null);
    } catch (err) {
      setReauthError(err instanceof ApiClientError ? err.body.message : "Could not confirm this action.");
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
        <Button variant="secondary" onClick={() => { setSensitiveAction("export"); setReauthError(null); }}>
          Download export manifest
        </Button>
      </div>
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
              <Input id="title" required value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="category">Category</FieldLabel>
              <Select id="category" value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="screenshot">Screenshot / image</option>
                <option value="message">Chat / message</option>
                <option value="email">Email</option>
                <option value="audio">Audio</option>
                <option value="video">Video</option>
                <option value="url">URL / identifier</option>
                <option value="note">Note</option>
                <option value="physical-reference">Physical evidence reference</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="user-date">Date you associate with this (optional)</FieldLabel>
              <Input id="user-date" value={userDate} onChange={(event) => setUserDate(event.target.value)} />
              <p className="mt-1 text-xs text-muted">This is your date, not the upload timestamp.</p>
            </div>
            <div>
              <FieldLabel htmlFor="notes">Notes</FieldLabel>
              <Textarea id="notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="file">File (optional, max 15 MB)</FieldLabel>
              <Input
                id="file"
                type="file"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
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
                <p className="mt-3 break-all text-xs text-muted">
                  Upload time: {item.uploaded_at ?? "—"}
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
                <div className="mt-4">
                  <Button
                    variant="danger"
                    onClick={() => {
                      setDeleteId(item.id);
                      setSensitiveAction("delete");
                      setReauthError(null);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
      <ConfirmAction
        open={Boolean(sensitiveAction)}
        title={sensitiveAction === "delete" ? "Confirm deletion" : "Confirm export"}
        description="Export and deletion require your password. Galini will not include file contents in the export manifest."
        confirmLabel={sensitiveAction === "delete" ? "Delete" : "Export"}
        danger={sensitiveAction === "delete"}
        onClose={() => {
          setSensitiveAction(null);
          setPassword("");
        }}
        onConfirm={() => void confirmSensitive()}
      >
        <div className="mb-4">
          <FieldLabel htmlFor="reauth">Account password</FieldLabel>
          <Input
            id="reauth"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {reauthError ? <p className="mt-2 text-sm text-danger">{reauthError}</p> : null}
        </div>
      </ConfirmAction>
    </div>
  );
}
