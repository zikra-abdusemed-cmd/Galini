"use client";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { QuickExitButton } from "@/components/layout/QuickExit";
import { api, ApiClientError } from "@/lib/api";
import { useState } from "react";

export function LockScreen({
  hasPin,
  onUnlocked,
}: {
  hasPin: boolean;
  onUnlocked: () => void;
}) {
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function unlock(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await api("/api/v1/privacy/unlock", {
        method: "POST",
        body: JSON.stringify(pin ? { pin } : { password }),
      });
      onUnlocked();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "Unlock failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-beige-50 p-6">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 shadow-card">
        <p className="font-display text-3xl italic text-pink-600">Notes</p>
        <p className="mt-3 text-sm leading-6 text-muted">
          This session is locked. Unlock with your PIN or password. Quick exit does not erase
          history or hide this visit from your network.
        </p>
        <form className="mt-6 space-y-4" onSubmit={unlock}>
          {hasPin ? (
            <div>
              <FieldLabel htmlFor="unlock-pin">PIN</FieldLabel>
              <Input
                id="unlock-pin"
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                onChange={(event) => setPin(event.target.value)}
              />
            </div>
          ) : null}
          <div>
            <FieldLabel htmlFor="unlock-password">{hasPin ? "Or use your password" : "Password"}</FieldLabel>
            <Input
              id="unlock-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <div className="flex items-center justify-between gap-3">
            <QuickExitButton />
            <Button type="submit" disabled={pending}>
              {pending ? "Unlocking…" : "Unlock"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
