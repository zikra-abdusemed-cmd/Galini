"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmAction } from "@/components/shared/ConfirmAction";
import { Alert, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Feedback";
import { api, ApiClientError } from "@/lib/api";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Item = {
  id: string;
  group_name: string;
  title: string;
  why_it_helps: string;
  caution: string;
  related_route: string | null;
  status: "complete" | "incomplete" | "not_applicable";
};

export default function SafetyPlanPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  async function load() {
    const result = await api<{ data: { items: Item[]; note: string } }>("/api/v1/safety-plan");
    setItems(result.data.items);
    setNote(result.data.note);
  }

  useEffect(() => {
    load()
      .catch((err) => setError(err instanceof ApiClientError ? err.body.message : "Unable to load the plan."))
      .finally(() => setLoading(false));
  }, []);

  async function setStatus(id: string, status: Item["status"]) {
    await api(`/api/v1/safety-plan/items/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    setItems((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
  }

  const groups = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const item of items) {
      const list = map.get(item.group_name) ?? [];
      list.push(item);
      map.set(item.group_name, list);
    }
    return Array.from(map.entries());
  }, [items]);

  if (loading) return <LoadingState label="Loading safety plan" />;

  return (
    <div>
      <PageHeader
        eyebrow="Safety Plan"
        title="A checklist you can take at your own pace."
        description="None of these steps is required. Changing passwords, blocking someone, or tightening privacy settings may be visible to a person who already has access."
      />
      <Alert tone="warning" title="Safety before convenience">
        {note}
      </Alert>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      <div className="mt-4">
        <Button variant="quiet" onClick={() => setResetOpen(true)}>
          Reset my progress
        </Button>
      </div>
      <div className="mt-8 space-y-8">
        {groups.map(([group, groupItems]) => (
          <section key={group}>
            <h2 className="mb-4 font-display text-2xl">{group}</h2>
            <div className="space-y-4">
              {groupItems.map((item) => (
                <Card key={item.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="font-display text-xl">{item.title}</h3>
                    <StatusBadge
                      tone={
                        item.status === "complete"
                          ? "success"
                          : item.status === "not_applicable"
                            ? "neutral"
                            : "warning"
                      }
                    >
                      {item.status.replace("_", " ")}
                    </StatusBadge>
                  </div>
                  <p className="mt-2 text-sm leading-6">{item.why_it_helps}</p>
                  {item.caution ? (
                    <p className="mt-2 text-sm leading-6 text-warning">{item.caution}</p>
                  ) : null}
                  {item.related_route ? (
                    <Link href={item.related_route} className="mt-3 inline-block text-sm text-pink-600">
                      Open related Galini area
                    </Link>
                  ) : null}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => void setStatus(item.id, "complete")}>
                      Mark complete
                    </Button>
                    <Button variant="quiet" onClick={() => void setStatus(item.id, "incomplete")}>
                      Incomplete
                    </Button>
                    <Button variant="quiet" onClick={() => void setStatus(item.id, "not_applicable")}>
                      Not applicable
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
      <ConfirmAction
        spec={resetOpen ? {
          title: "Reset progress?",
          body: "All checklist marks for this account will return to incomplete.",
          confirmLabel: "Reset",
          danger: true,
          run: async () => {
            await api("/api/v1/safety-plan/progress", { method: "DELETE" });
            await load();
          },
        } : null}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
