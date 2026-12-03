"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Alert, PageHeader } from "@/components/ui/Feedback";
import { FieldLabel, Input } from "@/components/ui/Input";
import { quickExit } from "@/components/layout/QuickExit";
import { api, ApiClientError } from "@/lib/api";
import { useEffect, useState } from "react";

type Status = {
  locked: boolean;
  has_pin: boolean;
  idle_minutes: number;
  quick_exit_url: string;
  limitations: string[];
};

export default function PrivacyPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const result = await api<{ data: Status }>("/api/v1/privacy/status");
    setStatus(result.data);
  }

  useEffect(() => {
    void load();
  }, []);

  async function savePin(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await api("/api/v1/privacy/pin", { method: "POST", body: JSON.stringify({ pin }) });
      setPin("");
      setMessage("PIN saved. It is stored as a hash, not as the digits themselves.");
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.body.message : "Could not save the PIN.");
    }
  }

  async function lock() {
    await api("/api/v1/privacy/lock", { method: "POST" });
    window.location.reload();
  }

  return (
    <div>
      <PageHeader
        eyebrow="Privacy & Security"
        title="Reduce what someone nearby can see."
        description="These controls are honest about their limits. They cannot detect every form of surveillance or erase your browser history."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-display text-2xl">Quick exit</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Opens a neutral destination and replaces this page in the tab. Shift+Escape does the same.
            It does not delete history, downloads, DNS records, screenshots, or monitoring software.
          </p>
          <Button className="mt-4" onClick={() => quickExit(status?.quick_exit_url)}>
            Leave this page now
          </Button>
        </Card>
        <Card>
          <h2 className="font-display text-2xl">Session lock</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Hides Galini behind a bland screen until you unlock with a PIN or password. Sessions also
            end after {status?.idle_minutes ?? 20} minutes of inactivity.
          </p>
          <Button className="mt-4" variant="secondary" onClick={() => void lock()}>
            Lock this session
          </Button>
        </Card>
        <Card>
          <h2 className="font-display text-2xl">PIN</h2>
          <form className="mt-4 space-y-3" onSubmit={savePin}>
            <FieldLabel htmlFor="pin">4–12 digit PIN</FieldLabel>
            <Input
              id="pin"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
            />
            <Button type="submit">Save PIN</Button>
          </form>
          {status?.has_pin ? <p className="mt-3 text-sm text-success">A PIN is already set.</p> : null}
          {message ? <p className="mt-3 text-sm text-success">{message}</p> : null}
          {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        </Card>
        <Card>
          <h2 className="font-display text-2xl">What this cannot do</h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-muted">
            {(status?.limitations ?? []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="mt-6">
        <Alert tone="info">
          Browser titles stay generic (“Galini”). Notifications are not used for incident details.
        </Alert>
      </div>
    </div>
  );
}
