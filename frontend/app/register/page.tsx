"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { PrivacyNotice } from "@/components/ui/Feedback";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 10) {
      setError("Use at least 10 characters.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          display_name: displayName || null,
        }),
      });
      await refresh();
      router.replace("/home");
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409 && err.body.code === "EMAIL_IN_USE") {
        setError("This email already has an account. Sign in instead, or use a different email.");
      } else {
        setError(err instanceof ApiClientError ? err.body.message : "Could not create the account.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout title="Create an account" description="Use an email you control. A legal name is optional.">
      <form className="space-y-4" onSubmit={onSubmit}>
        <div>
          <FieldLabel htmlFor="display">What should we call you? (optional)</FieldLabel>
          <Input id="display" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="email">Email</FieldLabel>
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
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            aria-describedby="password-length"
            minLength={10}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <p id="password-length" className="mt-1 text-sm text-muted">Use at least 10 characters.</p>
        </div>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <PrivacyNotice>
          Galini stores your email, password hash, and the information you later choose to save in
          each module. You can delete evidence records and safety-plan progress from those screens.
        </PrivacyNotice>
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-brand underline underline-offset-2">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
