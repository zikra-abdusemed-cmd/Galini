"use client";
import { Wordmark } from "@/components/shared/Wordmark";

import { Button } from "@/components/ui/Button";
import { FieldLabel, Input } from "@/components/ui/Input";
import { QuickExitButton } from "@/components/layout/QuickExit";
import { api } from "@/lib/api";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import { useState } from "react";

export function LockScreen({
  hasPin,
  onUnlocked,
}: {
  hasPin: boolean;
  onUnlocked: () => void;
}) {
  const { t } = useI18n();
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<Key | null>(null);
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
      setError(errorKey(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-beige-50 p-6">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 shadow-card">
        <p className="font-display text-3xl italic text-pink-600"><Wordmark label={t("app.name")} /></p>
        <p className="mt-3 text-sm leading-6 text-muted">{t("lock.legacyBody")}</p>
        <form className="mt-6 space-y-4" onSubmit={unlock}>
          {hasPin ? (
            <div>
              <FieldLabel htmlFor="unlock-pin">{t("lock.pin")}</FieldLabel>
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
            <FieldLabel htmlFor="unlock-password">{t(hasPin ? "lock.usePassword" : "auth.password")}</FieldLabel>
            <Input
              id="unlock-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {error ? <p role="alert" className="text-sm text-danger">{t(error)}</p> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <QuickExitButton />
            <Button type="submit" disabled={pending}>
              {t(pending ? "lock.unlocking" : "lock.unlock")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
