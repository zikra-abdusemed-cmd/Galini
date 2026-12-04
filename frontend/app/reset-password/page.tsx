"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { QuickExitButton } from "@/components/layout/QuickExit";
import { api, ApiClientError } from "@/lib/api";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState } from "react";

function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 10) { setError("Use at least 10 characters."); return; }
    if (password !== confirm) { setError("The passwords do not match."); return; }
    setPending(true); setError(null);
    try {
      await api("/api/v1/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
      router.replace("/login?password-reset=1");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Please request a new reset link.");
    } finally { setPending(false); }
  }
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
    <div className="mb-6 flex items-center justify-between"><Link href="/" className="font-display text-2xl italic text-pink-600">Galini</Link><QuickExitButton /></div>
    <h1 className="font-display text-4xl">Choose a new password</h1>
    {!token ? <p className="mt-3 text-sm text-muted">This reset link is missing. Request a new link to continue.</p> : <form className="mt-8 space-y-4" onSubmit={submit}>
      <div><FieldLabel htmlFor="password">New password</FieldLabel><Input id="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div><FieldLabel htmlFor="confirm">Confirm new password</FieldLabel><Input id="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={confirm} onChange={e => setConfirm(e.target.value)} /></div>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" disabled={pending} className="w-full">{pending ? "Updating…" : "Update password"}</Button>
    </form>}
    <p className="mt-6 text-sm"><Link href="/forgot-password" className="text-pink-600">Request a new reset link</Link></p>
  </main>;
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">Loading…</main>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
