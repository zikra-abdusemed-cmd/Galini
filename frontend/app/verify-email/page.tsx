"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

export default function VerifyEmailPage() {
  const [status, setStatus] = useState("Checking verification link…");
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("token") || "";
    if (!value) { setStatus("This verification link is missing its token."); return; }
    void api("/api/v1/auth/verify-email", { method: "POST", body: JSON.stringify({ token: value }) })
      .then(() => setStatus("Your email is verified. You can now sign in."))
      .catch(() => setStatus("This link is invalid, expired, or already used. Request another verification email."));
  }, []);
  async function resend() {
    const email = window.prompt("Enter the email address you registered with");
    if (!email) return;
    try {
      await api("/api/v1/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) });
      setStatus("If an unverified account exists for that email, instructions will be sent.");
    } catch { setStatus("The request could not be completed. Please try again shortly."); }
  }
  return <main className="mx-auto max-w-lg px-4 py-16"><h1 className="font-display text-3xl">Email verification</h1>
    <p className="mt-4" role="status">{status}</p>
    {status.includes("invalid") || status.includes("expired") || status.includes("missing") ? <button className="mt-5 underline" onClick={() => void resend()}>Resend verification email</button> : null}
    <p className="mt-6"><Link className="text-pink-700 underline" href="/login">Sign in</Link></p>
  </main>;
}
