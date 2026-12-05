"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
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
      await refresh();
      router.replace("/home");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "Sign-in failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout title="Sign in" description="Use the email you chose when creating your account.">
      <form className="space-y-4" onSubmit={onSubmit}>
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
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted">
        <Link href="/forgot-password" className="text-brand underline underline-offset-2">Forgot your password?</Link>
      </p>
      <p className="mt-3 text-sm text-muted">
        Need an account?{" "}
        <Link href="/register" className="text-brand underline underline-offset-2">
          Create one
        </Link>
      </p>
    </AuthLayout>
  );
}
