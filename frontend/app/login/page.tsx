"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { PublicHeader } from "@/components/layout/QuickExit";
import { api } from "@/lib/api";
import { roleHome } from "@/lib/auth/roles";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import type { Me } from "@/types/chat";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<Key | null>(null);
  const [pending, setPending] = useState(false);
  const verified = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("verified") === "1";
  const nextParam = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("next") : null;
  const next = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : null;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await api<{ data: Me }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      const role = result.data?.role;
      const verifiedPro = ["lawyer", "psychologist", "counselor", "therapist"].includes(role ?? "") && result.data?.verified;
      router.replace(next && !(next === "/professional-application" && verifiedPro) ? next : roleHome(role));
    } catch (err) {
      setError(errorKey(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <PublicHeader />
      <h1 className="font-display text-4xl">{t("auth.signIn")}</h1>
      <p className="mt-2 text-sm text-muted">{t("auth.signInIntro")}</p>
      {verified ? <p role="status" className="mt-3 text-sm text-green-700">{t("auth.emailVerified")}</p> : null}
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
              if (email && !email.includes("@")) setError("auth.invalidEmail");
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
        {error ? <p className="text-sm text-danger">{t(error)}</p> : null}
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
