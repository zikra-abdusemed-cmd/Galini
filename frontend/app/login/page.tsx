"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { QuickExitButton } from "@/components/layout/QuickExit";
import { api, ApiClientError } from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await api("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.replace("/home");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "Sign-in failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/" className="font-display text-2xl italic text-pink-600">
          Galini
        </Link>
        <QuickExitButton />
      </div>
      <h1 className="font-display text-4xl">Sign in</h1>
      <p className="mt-2 text-sm text-muted">Use the email you chose when creating your account.</p>
      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        <div>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onBlur={() => {
              if (email && !email.includes("@")) setError("Enter a valid email.");
            }}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="password">Password</FieldLabel>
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
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted">
        <Link href="/forgot-password" className="text-pink-600">Forgot your password?</Link>
      </p>
      <p className="mt-3 text-sm text-muted">
        Need an account?{" "}
        <Link href="/register" className="text-pink-600">
          Create one
        </Link>
      </p>
    </div>
  );
}
