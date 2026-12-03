"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { PrivacyNotice } from "@/components/ui/Feedback";
import { QuickExitButton } from "@/components/layout/QuickExit";
import { api, ApiClientError } from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RegisterPage() {
  const router = useRouter();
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
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/" className="font-display text-2xl italic text-pink-600">
          Galini
        </Link>
        <QuickExitButton />
      </div>
      <h1 className="font-display text-4xl">Create an account</h1>
      <p className="mt-2 text-sm text-muted">A legal name is not required. Choose any email you control.</p>
      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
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
            minLength={10}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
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
        <Link href="/login" className="text-pink-600">
          Sign in
        </Link>
      </p>
    </div>
  );
}
