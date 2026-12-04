"use client";
import { useEffect, useState } from "react";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { InlineNotice } from "@/components/ui/InlineNotice";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { authApi } from "@/lib/api/chat";
import { useAuth } from "@/lib/auth/AuthContext";
import { errorText, useI18n, type Key } from "@/lib/i18n";
import type { Me } from "@/types/chat";

/** Stand-in for the shared sign-in (owned by the integration team). Works only when GALINI_DEMO_AUTH=1. */
export function DemoSignIn() {
  const { t } = useI18n();
  const { signedIn } = useAuth();
  const [personas, setPersonas] = useState<Me[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { authApi.personas().then(setPersonas).catch((e) => setErr(errorText(e, t))); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 flex justify-end"><LanguageSwitcher /></div>
      <h1 className="text-2xl font-semibold">{t("app.name")}</h1>
      <p className="mt-1 text-muted">{t("app.tagline")}</p>
      <div className="mt-6"><InlineNotice tone="warning">{t("signin.demoNotice")}</InlineNotice></div>
      {err && <p role="alert" className="mt-4 text-sm text-danger">{err}</p>}
      {!personas && !err && <p className="mt-4 text-sm text-muted">{t("common.loading")}</p>}
      <h2 className="mt-6 text-sm font-medium text-muted">{t("signin.choose")}</h2>
      <ul className="mt-2 grid gap-2">
        {personas?.map((p) => (
          <li key={p.id}>
            <button
              onClick={async () => { try { signedIn(await authApi.login(p.id)); } catch (e) { setErr(errorText(e, t)); } }}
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
    </main>
  );
}
