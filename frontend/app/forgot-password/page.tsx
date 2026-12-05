"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { api, ApiClientError } from "@/lib/api";
import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setPending(true); setError(null);
    try {
      await api("/api/v1/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Please try again.");
    } finally { setPending(false); }
  }
  return <AuthLayout title="Reset your password">
    {sent ? <p role="status" className="mt-4 text-sm text-muted">If an account exists for that email, password reset instructions will be sent.</p> : <>
      <p className="mt-2 text-sm text-muted">Enter the email for your account. If it matches, we’ll send a reset link.</p>
      <form className="space-y-4" onSubmit={submit}>
        <div><FieldLabel htmlFor="email">Email</FieldLabel><Input id="email" type="email" autoComplete="email" required maxLength={320} value={email} onChange={e => setEmail(e.target.value)} /></div>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" disabled={pending} className="w-full">{pending ? "Sending…" : "Send reset link"}</Button>
      </form>
    </>}
    <p className="mt-6 text-sm"><Link href="/login" className="text-brand underline underline-offset-2">Back to sign in</Link></p>
  </AuthLayout>;
}
