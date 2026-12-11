"use client";
import { Wordmark } from "@/components/shared/Wordmark";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Input } from "@/components/ui/Input";
import { authApi } from "@/lib/api/chat";
import { useAuth } from "@/lib/auth/AuthContext";
import { errorKey, useI18n, type Key } from "@/lib/i18n";
import type { Me } from "@/types/chat";

/** Sign-in shown inside the app shell when there is no session (for example right after "Sign out").
 *  Email sign-in always works. Demo personas appear only when the server has demo sign-in enabled
 *  (GALINI_DEMO_AUTH=1); in production that endpoint answers 404 and the demo section is hidden. */
export function DemoSignIn() {
  const { t } = useI18n();
  const { signedIn } = useAuth();
  // undefined = still checking, null = demo sign-in disabled on this server
  const [personas, setPersonas] = useState<Me[] | null | undefined>(undefined);
  const [err, setErr] = useState<Key | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    authApi.personas()
      .then(setPersonas)
      .catch((e: { status?: number }) => {
        setPersonas(null);
        if (e?.status !== 404) setErr(errorKey(e));
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function submitAccount(event: React.FormEvent) {
    event.preventDefault();
    if (mode === "register" && password.length < 10) { setErr("auth.passwordShort"); return; }
    setErr(null);
    setBusy(true);
    try {
      const account = mode === "login"
        ? await authApi.passwordLogin(email, password)
        : await authApi.register(email, password, displayName || undefined);
      signedIn(account);
    } catch (e) { setErr(errorKey(e)); } finally { setBusy(false); }
  }

  const demoEnabled = Array.isArray(personas);
  const field = "min-h-11 rounded-xl border-line p-3 font-normal";

  return (
    <div className="galini-product">
      <main className="product-account mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
        <div className="mb-6 flex justify-end"><LanguageSwitcher /></div>
        <h1 className="product-title font-display"><Wordmark label={t("app.name")} /></h1>
        <p className="mt-1 text-muted">{t("app.tagline")}</p>
        {demoEnabled && <div className="mt-6"><InlineNotice tone="warning">{t("signin.demoNotice")}</InlineNotice></div>}
        {err && <p role="alert" className="mt-4 text-sm text-danger">{t(err)}</p>}
        <form onSubmit={submitAccount} className="mt-5 grid gap-3 rounded-card border border-line bg-surface p-4">
          <h2 className="font-medium">{t(mode === "login" ? "auth.signIn" : "auth.createTitle")}</h2>
          {mode === "register" && (
            <label className="grid gap-1 text-sm font-medium">{t("auth.displayName")}
              <Input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} className={field} />
            </label>
          )}
          <label className="grid gap-1 text-sm font-medium">{t("auth.email")}
            <Input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className={field} />
          </label>
          <label className="grid gap-1 text-sm font-medium">{t("auth.password")}
            <Input required type="password" autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={mode === "register" ? 10 : 1} value={password} onChange={(event) => setPassword(event.target.value)} className={field} />
          </label>
          <button disabled={busy} className="min-h-11 rounded-xl bg-pink-600 px-4 font-medium text-white disabled:opacity-60" type="submit">
            {busy ? t(mode === "login" ? "auth.signingIn" : "auth.creating") : t(mode === "login" ? "auth.signIn" : "auth.createAccount")}
          </button>
          <button type="button" className="min-h-11 text-sm text-pink-700" onClick={() => { setErr(null); setMode(mode === "login" ? "register" : "login"); }}>
            {t(mode === "login" ? "auth.createOne" : "auth.haveAccount")}
          </button>
          {mode === "login" && <Link href="/forgot-password" className="text-center text-sm text-pink-700">{t("auth.forgot")}</Link>}
        </form>
        {personas === undefined && <p className="mt-4 text-sm text-muted">{t("common.loading")}</p>}
        {demoEnabled && personas.length > 0 && (
          <>
            <h2 className="mt-6 text-sm font-medium text-muted">{t("signin.choose")}</h2>
            <ul className="mt-2 grid gap-2">
              {personas.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={async () => { try { signedIn(await authApi.login(p.id)); } catch (e) { setErr(errorKey(e)); } }}
                    className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-2 text-left hover:bg-pink-50"
                  >
                    <span>
                      <span className="block font-medium">{p.alias}</span>
                      <span className="block text-sm text-muted">{t(`role.${p.role}` as Key)}</span>
                    </span>
                    {p.role !== "survivor" && <StatusBadge tone={p.verified ? "success" : "warning"}>{p.verified ? t("common.verified") : t("common.unverified")}</StatusBadge>}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
