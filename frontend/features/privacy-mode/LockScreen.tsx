"use client";
import { useEffect, useRef, useState } from "react";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth/AuthContext";
import { errorKey, useI18n, type Key } from "@/lib/i18n";

/** Shown instead of ALL protected content while the session is locked. Reveals nothing about the user's data.
 *  Recovery path is always visible: sign out, then sign in again. */
export function LockScreen() {
  const { t } = useI18n();
  const { unlock, signOut } = useAuth();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);

  return (
    <div className="galini-product">
      <main className="product-account mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
        <div className="mb-6 flex justify-end"><LanguageSwitcher /></div>
        <h1 className="product-title font-display">{t("lock.title")}</h1>
        <p className="mt-2 text-muted">{t("lock.body")}</p>
        <form
          className="mt-6"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true); setErr(null);
            try { await unlock(pin); } catch (x) { setErr(errorKey(x)); setPin(""); input.current?.focus(); } finally { setBusy(false); }
          }}
        >
          <label htmlFor="lock-pin" className="block text-sm font-medium">{t("lock.pin")}</label>
          <input
            id="lock-pin" ref={input} type="password" inputMode="numeric" autoComplete="off" pattern="\d*" maxLength={8}
            value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            aria-describedby={err ? "lock-err" : undefined}
            className="mt-1 h-12 w-full rounded-xl border border-line bg-surface px-4 text-center text-xl tracking-[0.5em]"
          />
          {err && <p id="lock-err" role="alert" className="mt-2 text-sm text-danger">{t(err)}</p>}
          <Button type="submit" className="mt-4 w-full" loading={busy} disabled={pin.length < 4}>{t("lock.unlock")}</Button>
        </form>
        <p className="mt-6 text-sm leading-relaxed text-muted">{t("lock.forgot")}</p>
        <Button variant="secondary" className="mt-3" onClick={signOut}>{t("shell.signOut")}</Button>
      </main>
    </div>
  );
}
