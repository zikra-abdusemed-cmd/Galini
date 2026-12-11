"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { PublicHeader } from "@/components/layout/QuickExit";
import { api, ApiClientError } from "@/lib/api";
import { errorText, useI18n } from "@/lib/i18n";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setVerificationRequired(false);
    try {
      await api("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.replace("/home");
    } catch (err) {
      setError(errorText(err, t));
      setVerificationRequired(err instanceof ApiClientError && err.body.code === "EMAIL_VERIFICATION_REQUIRED");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <PublicHeader />
      <h1 className="font-display text-4xl">{t("auth.signIn")}</h1>
      <p className="mt-2 text-sm text-muted">{t("auth.signInIntro")}</p>
      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        <div>
          <FieldLabel htmlFor="email">{t("auth.email")}</FieldLabel>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onBlur={() => {
              if (email && !email.includes("@")) setError(t("auth.invalidEmail"));
            }}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="password">{t("auth.password")}</FieldLabel>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        {verificationRequired ? <button type="button" className="text-sm text-pink-700 underline" onClick={async () => {
          try { await api("/api/v1/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) });
            setError("If an unverified account exists for that email, instructions will be sent."); }
          catch { setError("The request could not be completed. Please try again shortly."); }
        }}>Resend verification email</button> : null}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? t("auth.signingIn") : t("auth.signIn")}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted">
        <Link href="/forgot-password" className="text-pink-600">{t("auth.forgot")}</Link>
      </p>
      <p className="mt-3 text-sm text-muted">
        {t("auth.needAccount")}{" "}
        <Link href="/register" className="text-pink-600">
          {t("auth.createOne")}
        </Link>
      </p>
    </div>
  );
}
