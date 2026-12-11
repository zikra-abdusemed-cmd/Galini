"use client";
import { AccountFrame } from "@/components/layout/AccountFrame";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export default function AuthCallbackPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [error, setError] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const token = params.get("access_token");
    const query = new URLSearchParams(window.location.search);
    const tokenHash = query.get("token_hash");
    const type = query.get("type");
    const next = params.get("next") || "/home";
    if (!token && tokenHash && type === "signup") {
      router.replace("/login?verified=1");
      return;
    }
    if (!token) {
      router.replace("/login?verified=1");
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    void api("/api/v1/auth/callback", {
      method: "POST",
      body: JSON.stringify({ access_token: token }),
    }).then(() => router.replace(next.startsWith("/") ? next : "/home"))
      .catch(() => setError(true));
  }, [router]);

  return <AccountFrame navigation={false}>
    <p role={error ? "alert" : "status"} className="text-sm text-muted">
      {error ? t("auth.callbackInvalid") : t("auth.verifying")}
    </p>
  </AccountFrame>;
}
