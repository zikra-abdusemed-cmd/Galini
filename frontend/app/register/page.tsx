"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { PrivacyNotice } from "@/components/ui/Feedback";
import { PublicHeader } from "@/components/layout/QuickExit";
import { api } from "@/lib/api";
import { errorText, useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth/AuthContext";
import type { Me } from "@/types/chat";
import Link from "next/link";
import { useState } from "react";

export default function RegisterPage() {
  const { t } = useI18n();
  const { signedIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [registered, setRegistered] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 10) {
      setError(t("auth.passwordShort"));
      return;
    }
    setPending(true);
    setError(null);
    try {
      const response = await api<{data: Me}>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          display_name: displayName || null,
        }),
      });
      signedIn(response.data);
      setRegistered(true);
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <PublicHeader />
      <Link href="/emergency" className="mb-4 text-sm text-pink-700 underline">Emergency contacts (no account needed)</Link>
      <h1 className="font-display text-4xl">{t("auth.createTitle")}</h1>
      {registered ? <div className="mt-6 rounded-xl border border-pink-200 bg-pink-50 p-4" role="status">
        <p className="font-semibold">Your account is ready.</p>
        <p className="mt-2 text-sm">You can sign in with your email and password. You can also use Get Guidance, Find Support, and emergency information without an account.</p>
        <Link className="mt-3 inline-block text-pink-700 underline" href="/home">Continue to Galini</Link>
      </div> : null}
      <p className="mt-2 text-sm text-muted">{t("auth.createIntro")}</p>
      {!registered ? <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        <div>
          <FieldLabel htmlFor="display">{t("auth.displayName")}</FieldLabel>
          <Input id="display" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="email">{t("auth.email")}</FieldLabel>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="password">{t("auth.password")}</FieldLabel>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <PrivacyNotice>{t("auth.registerPrivacy")}</PrivacyNotice>
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? t("auth.creating") : t("auth.createAccount")}
        </Button>
      </form> : null}
      <p className="mt-6 text-sm text-muted">
        {t("auth.haveAccount")}{" "}
        <Link href="/login" className="text-pink-600">
          {t("auth.signIn")}
        </Link>
      </p>
    </div>
  );
}
