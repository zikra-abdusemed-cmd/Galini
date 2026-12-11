"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { PublicHeader } from "@/components/layout/QuickExit";
import { api } from "@/lib/api";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setPending(true); setError(null);
    try {
      await api("/api/v1/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
      setSent(true);
    } catch (err) {
      setError(errorKey(err));
    } finally { setPending(false); }
  }
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
    <PublicHeader />
    <h1 className="font-display text-4xl">{t("auth.resetTitle")}</h1>
    {sent ? <p role="status" className="mt-4 text-sm text-muted">{t("auth.resetSent")}</p> : <>
      <p className="mt-2 text-sm text-muted">{t("auth.resetIntro")}</p>
      <form className="mt-8 space-y-4" onSubmit={submit}>
        <div><FieldLabel htmlFor="email">{t("auth.email")}</FieldLabel><Input id="email" type="email" autoComplete="email" required maxLength={320} value={email} onChange={e => setEmail(e.target.value)} /></div>
        {error ? <p role="alert" className="text-sm text-danger">{t(error)}</p> : null}
        <Button type="submit" disabled={pending} className="w-full">{pending ? t("auth.sending") : t("auth.sendLink")}</Button>
      </form>
    </>}
    <p className="mt-6 text-sm"><Link href="/login" className="text-pink-600">{t("auth.backToSignIn")}</Link></p>
  </main>;
}
