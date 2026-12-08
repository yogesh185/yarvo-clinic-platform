"use client";

import * as React from "react";
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  Skeleton,
  StatusBadge,
  Toast,
  type DataTableColumn,
} from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface QueueState {
  queue: {
    id: string;
    status: string;
    current_token: number;
    avg_wait_minutes: number;
    instructions: string;
  } | null;
  entries: Array<{ id: string; token_number: number; position: number; status: string }>;
}

export default function ReceptionQueueBoardPage() {
  const [state, setState] = React.useState<QueueState | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiFetch<QueueState>("/api/v1/queue/current");
    if (res.error || !res.data) {
      setError(res.error?.message ?? "Unable to load queue.");
      setLoading(false);
      return;
    }
    setState(res.data);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function queueAction(action: "call-next" | "recall" | "pause" | "resume") {
    if (!state?.queue) return;
    setToast(null);
    const res = await apiFetch(`/api/v1/queue/${state.queue.id}/${action}`, { method: "POST" });
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setToast({ type: "success", text: `Queue ${action} succeeded.` });
    await load();
  }

  async function skipEntry(entryId: string) {
    if (!state?.queue) return;
    const res = await apiFetch(`/api/v1/queue/${state.queue.id}/skip`, {
      method: "POST",
      body: JSON.stringify({ entryId }),
    });
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    await load();
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorState description={error} onRetry={load} />;
  }

  if (!state?.queue) {
    return (
      <EmptyState
        title="No active queue for today"
        description="Check in an appointment from Appointments to initialize today's live token queue."
      />
    );
  }

  const nextWaiting = state.entries.find((e) => e.status === "waiting");

  const columns: DataTableColumn<{ id: string; token_number: number; position: number; status: string }>[] = [
    {
      key: "token",
      header: "Token #",
      render: (r) => <span className="font-mono text-base font-bold">#{r.token_number}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge
          label={r.status}
          variant={
            r.status === "called" ? "info" : r.status === "completed" ? "success" : "warning"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (r) =>
        r.status === "waiting" ? (
          <Button size="sm" variant="outline" onClick={() => void skipEntry(r.id)}>
            Skip
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="grid gap-4 rounded-[12px] border border-[#E4E7EC] bg-white p-6 md:grid-cols-3 md:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
            Now Serving
          </p>
          <p className="mt-1 font-mono text-4xl font-bold text-[#315CFF]">
            #{state.queue.current_token}
          </p>
          <StatusBadge
            label={state.queue.status}
            variant={state.queue.status === "active" ? "success" : "warning"}
            className="mt-2"
          />
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
            Next Waiting
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#172033]">
            {nextWaiting ? `#${nextWaiting.token_number}` : "None"}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            Avg wait: ~{state.queue.avg_wait_minutes} mins/patient
          </p>
        </div>

        <div className="flex flex-wrap gap-2 md:justify-end">
          <Button onClick={() => void queueAction("call-next")}>Call Next</Button>
          <Button variant="outline" onClick={() => void queueAction("recall")}>
            Recall
          </Button>
          {state.queue.status === "active" ? (
            <Button variant="secondary" onClick={() => void queueAction("pause")}>
              Pause
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => void queueAction("resume")}>
              Resume
            </Button>
          )}
        </div>
      </section>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Queue Updated" : "Action Blocked"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      <DataTable
        columns={columns}
        data={state.entries}
        keyExtractor={(r) => r.id}
        emptyTitle="No tokens in queue"
      />
    </div>
  );
}
