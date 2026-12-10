"use client";

import * as React from "react";
import Link from "next/link";
import { Button, EmptyState, Skeleton, StatusBadge, Toast } from "@yarvo/ui";

interface TicketRow {
  id: string;
  tenant_id: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  created_at: string;
}

export default function PlatformSupportPage() {
  const [tickets, setTickets] = React.useState<TicketRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await fetch("/api/v1/platform/support");
    const json = (await res.json()) as {
      data?: { tickets: TicketRow[] };
      error?: { message: string } | null;
    };
    if (json.data) {
      setTickets(json.data.tickets);
    } else if (json.error) {
      setErrorMsg(json.error.message);
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function handleResolve(id: string) {
    const res = await fetch("/api/v1/platform/support", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "resolved" }),
    });
    const json = (await res.json()) as { error?: { message: string } | null };
    if (!res.ok || json.error) {
      setToast({ type: "error", text: json.error?.message ?? "Unable to resolve ticket." });
      return;
    }
    setToast({ type: "success", text: "Support ticket marked resolved." });
    await load();
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <header className="flex items-center justify-between border-b border-[#E4E7EC] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Support Tickets</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Platform support operators cannot read patient PHI without a time-boxed break-glass log.
          </p>
        </div>
        <Link href="/" className="text-sm font-medium text-[#315CFF] hover:underline">
          Back to Overview
        </Link>
      </header>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Updated" : "Error"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : errorMsg ? (
        <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 text-sm text-[#667085]">
          <StatusBadge label="Zero-PHI Default" variant="success" className="mb-3" />
          <p>{errorMsg}</p>
        </div>
      ) : tickets.length === 0 ? (
        <EmptyState
          title="No support tickets"
          description="Open support tickets from clinic tenants will appear here."
        />
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#E4E7EC] bg-white p-5"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#172033]">{t.subject}</span>
                  <StatusBadge label={t.priority} variant={t.priority === "urgent" ? "error" : "info"} />
                  <StatusBadge
                    label={t.status}
                    variant={t.status === "resolved" ? "success" : "warning"}
                  />
                </div>
                {t.description && <p className="text-xs text-[#667085]">{t.description}</p>}
              </div>
              {t.status !== "resolved" && t.status !== "closed" && (
                <Button size="sm" variant="secondary" onClick={() => void handleResolve(t.id)}>
                  Mark Resolved
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
