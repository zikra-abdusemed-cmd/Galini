"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { AccountFrame } from "@/components/layout/AccountFrame";
import { api } from "@/lib/api";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { useEffect } from "react";

function ResetPasswordForm() {
  const { t } = useI18n();
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<Key | null>(null);
  const [pending, setPending] = useState(false);
  const [accessToken, setAccessToken] = useState("");
  const [recoveryReady, setRecoveryReady] = useState(false);
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("type") === "recovery") {
      setAccessToken(hash.get("access_token") ?? "");
      setRecoveryReady(true);
    }
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 10) { setError("auth.passwordShort"); return; }
    if (password !== confirm) { setError("auth.mismatch"); return; }
    setPending(true); setError(null);
    try {
      const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined;
      await api("/api/v1/auth/reset-password", { method: "POST", headers, body: JSON.stringify({ token: token || "supabase-recovery", password }) });
      router.replace("/login?password-reset=1");
    } catch (err) {
      setError(errorKey(err));
    } finally { setPending(false); }
  }
  return <AccountFrame>
    <h1 className="product-title font-display">{t("auth.newTitle")}</h1>
    {!token && !accessToken && !recoveryReady ? <p className="mt-3 text-sm text-muted">{t("auth.linkMissing")}</p> : !token && !accessToken ? <p className="mt-3 text-sm text-muted">{t("auth.recoveryInvalid")}</p> : <form className="mt-8 space-y-4" onSubmit={submit}>
      <div><FieldLabel htmlFor="password">{t("auth.newPassword")}</FieldLabel><Input id="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div><FieldLabel htmlFor="confirm">{t("auth.confirmPassword")}</FieldLabel><Input id="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={confirm} onChange={e => setConfirm(e.target.value)} /></div>
      {error ? <p role="alert" className="text-sm text-danger">{t(error)}</p> : null}
      <Button type="submit" disabled={pending} className="w-full">{pending ? t("auth.updating") : t("auth.update")}</Button>
    </form>}
    <p className="mt-6 text-sm"><Link href="/forgot-password" className="text-pink-600">{t("auth.requestNew")}</Link></p>
  </AccountFrame>;
}

function Loading() {
  const { t } = useI18n();
  return <AccountFrame navigation={false}>{t("common.loading")}</AccountFrame>;
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
