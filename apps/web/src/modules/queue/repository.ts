import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";

export interface CallNextResult {
  queue_id: string;
  entry_id: string;
  current_token: number;
  status: string;
}

export interface PublicQueueStatusDto {
  clinicName: string;
  tokenNumber: number;
  currentToken: number;
  estimatedWaitMinutes: number;
  queueStatus: string;
  entryStatus: string;
  instructions: string;
  channelName: string;
}

export interface QueueRepository {
  getCurrentQueue(tenantId: string): Promise<{
    queue: { id: string; status: string; current_token: number; avg_wait_minutes: number; instructions: string } | null;
    entries: Array<{ id: string; token_number: number; position: number; status: string }>;
  }>;
  callNextTx(tenantId: string, queueId: string, actorUserId: string): Promise<CallNextResult>;
  updateQueueStatus(tenantId: string, queueId: string, status: "active" | "paused", actorUserId: string): Promise<void>;
  recallCurrent(tenantId: string, queueId: string, actorUserId: string): Promise<{ currentToken: number; status: string }>;
  skipEntry(tenantId: string, queueId: string, entryId: string, actorUserId: string): Promise<void>;
  getPublicTokenStatus(publicToken: string): Promise<{
    clinicName: string;
    tenantId: string;
    queueId: string;
    queueDate: string;
    tokenNumber: number;
    currentToken: number;
    aheadCount: number;
    avgWaitMinutes: number;
    queueStatus: string;
    entryStatus: string;
    instructions: string;
  } | null>;
}

export function createSupabaseQueueRepository(client: SupabaseClient): QueueRepository {
  return {
    async getCurrentQueue(tenantId) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: queue } = await client
        .from("queues")
        .select("id, status, current_token, avg_wait_minutes, instructions")
        .eq("tenant_id", tenantId)
        .eq("queue_date", today)
        .maybeSingle();

      if (!queue) {
        return { queue: null, entries: [] };
      }

      const { data: entries } = await client
        .from("queue_entries")
        .select("id, token_number, position, status")
        .eq("tenant_id", tenantId)
        .eq("queue_id", queue.id)
        .order("position", { ascending: true });

      return {
        queue,
        entries: (entries ?? []) as Array<{ id: string; token_number: number; position: number; status: string }>,
      };
    },

    async callNextTx(tenantId, queueId, actorUserId) {
      const { data, error } = await client.rpc("call_next_tx", {
        p_tenant_id: tenantId,
        p_queue_id: queueId,
        p_actor_user_id: actorUserId,
      });

      if (error) {
        if (error.message.includes("QUEUE_PAUSED")) {
          throw new AppError("QUEUE_PAUSED", "Queue is currently paused.", 409);
        }
        if (error.message.includes("QUEUE_EMPTY")) {
          throw new AppError("QUEUE_EMPTY", "No waiting patients in queue.", 404);
        }
        if (error.message.includes("QUEUE_CLOSED")) {
          throw new AppError("QUEUE_CLOSED", "Queue is closed.", 409);
        }
        throw new AppError("QUEUE_CALL_NEXT_FAILED", "Unable to advance queue.", 500);
      }

      return data as CallNextResult;
    },

    async updateQueueStatus(tenantId, queueId, status, actorUserId) {
      const { error } = await client
        .from("queues")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("tenant_id", tenantId)
        .eq("id", queueId);

      if (error) {
        throw new AppError("QUEUE_UPDATE_FAILED", "Unable to update queue status.", 500);
      }

      await client.from("queue_events").insert({
        tenant_id: tenantId,
        queue_id: queueId,
        event_type: status === "paused" ? "queue_paused" : "queue_resumed",
        actor_user_id: actorUserId,
      });
    },

    async recallCurrent(tenantId, queueId, actorUserId) {
      const { data: queue, error } = await client
        .from("queues")
        .select("current_token, status")
        .eq("tenant_id", tenantId)
        .eq("id", queueId)
        .single();

      if (error || !queue) {
        throw new AppError("QUEUE_NOT_FOUND", "Queue not found.", 404);
      }

      await client.from("queue_events").insert({
        tenant_id: tenantId,
        queue_id: queueId,
        event_type: "token_recalled",
        token_number: queue.current_token,
        actor_user_id: actorUserId,
      });

      return { currentToken: queue.current_token as number, status: queue.status as string };
    },

    async skipEntry(tenantId, queueId, entryId, actorUserId) {
      const { error } = await client
        .from("queue_entries")
        .update({ status: "skipped", updated_at: new Date().toISOString() })
        .eq("tenant_id", tenantId)
        .eq("queue_id", queueId)
        .eq("id", entryId);

      if (error) {
        throw new AppError("QUEUE_SKIP_FAILED", "Unable to skip entry.", 500);
      }

      await client.from("queue_events").insert({
        tenant_id: tenantId,
        queue_id: queueId,
        entry_id: entryId,
        event_type: "token_skipped",
        actor_user_id: actorUserId,
      });
    },

    async getPublicTokenStatus(publicToken) {
      const { data: entry } = await client
        .from("queue_entries")
        .select("tenant_id, queue_id, token_number, position, status")
        .eq("public_token", publicToken)
        .maybeSingle();

      if (!entry) return null;

      const [{ data: queue }, { data: tenant }, { count: aheadCount }] = await Promise.all([
        client
          .from("queues")
          .select("queue_date, current_token, avg_wait_minutes, status, instructions")
          .eq("id", entry.queue_id)
          .single(),
        client.from("tenants").select("name").eq("id", entry.tenant_id).single(),
        client
          .from("queue_entries")
          .select("id", { count: "exact", head: true })
          .eq("queue_id", entry.queue_id)
          .eq("status", "waiting")
          .lt("position", entry.position),
      ]);

      if (!queue || !tenant) return null;

      return {
        clinicName: tenant.name as string,
        tenantId: entry.tenant_id as string,
        queueId: entry.queue_id as string,
        queueDate: String(queue.queue_date),
        tokenNumber: entry.token_number as number,
        currentToken: queue.current_token as number,
        aheadCount: aheadCount ?? 0,
        avgWaitMinutes: queue.avg_wait_minutes as number,
        queueStatus: queue.status as string,
        entryStatus: entry.status as string,
        instructions: queue.instructions as string,
      };
    },
  };
}
