"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { ErrorState, Skeleton, StatusBadge } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";
import { createSupabaseBrowserClient } from "@/infrastructure/supabase/client";

interface PublicQueuePayload {
  clinicName: string;
  tokenNumber: number;
  currentToken: number;
  estimatedWaitMinutes: number;
  queueStatus: string;
  entryStatus: string;
  instructions: string;
  channelName: string;
}

export default function PublicQueueTrackerPage() {
  const params = useParams<{ token: string }>();
  const [data, setData] = React.useState<PublicQueuePayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const fetchStatus = React.useCallback(async () => {
    const res = await apiFetch<PublicQueuePayload>(`/api/v1/public/queue/${params.token}`);
    if (res.error || !res.data) {
      setError(res.error?.message ?? "Queue tracker unavailable.");
      setLoading(false);
      return;
    }
    setData(res.data);
    setError(null);
    setLoading(false);
  }, [params.token]);

  React.useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  // Realtime subscription with 10s polling fallback
  React.useEffect(() => {
    const pollId = window.setInterval(() => {
      void fetchStatus();
    }, 10_000);

    if (!data?.channelName) {
      return () => window.clearInterval(pollId);
    }

    let supabase: ReturnType<typeof createSupabaseBrowserClient> | null = null;
    try {
      supabase = createSupabaseBrowserClient();
    } catch {
      return () => window.clearInterval(pollId);
    }

    const channel = supabase
      .channel(data.channelName, { config: { private: true } })
      .on("broadcast", { event: "queue_updated" }, (msg) => {
        const payload = msg.payload as { current_token?: number; status?: string } | undefined;
        if (payload?.current_token !== undefined) {
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  currentToken: payload.current_token ?? prev.currentToken,
                  queueStatus: payload.status ?? prev.queueStatus,
                }
              : prev,
          );
        }
      })
      .subscribe();

    return () => {
      window.clearInterval(pollId);
      if (supabase) void supabase.removeChannel(channel);
    };
  }, [data?.channelName, fetchStatus]);

  if (loading) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-6 py-12">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-48 w-full" />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto max-w-md px-6 py-12">
        <ErrorState title="Queue Unavailable" description={error ?? "Invalid token."} />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-8 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
          {data.clinicName}
        </p>
        <div className="mt-3 flex justify-center">
          <StatusBadge
            label={`Queue ${data.queueStatus}`}
            variant={data.queueStatus === "active" ? "success" : "warning"}
          />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 rounded-[10px] bg-[#F7F8FA] p-4">
          <div>
            <p className="text-xs text-[#667085]">Your Token</p>
            <p className="mt-1 font-mono text-3xl font-bold text-[#172033]">#{data.tokenNumber}</p>
          </div>
          <div>
            <p className="text-xs text-[#667085]">Now Serving</p>
            <p className="mt-1 font-mono text-3xl font-bold text-[#315CFF]">#{data.currentToken}</p>
          </div>
        </div>

        <p className="mt-4 text-sm text-[#172033]">
          Estimated wait: <strong>~{data.estimatedWaitMinutes} mins</strong>
        </p>
        <p className="mt-2 text-xs text-[#667085]">{data.instructions}</p>
      </div>
    </main>
  );
}
