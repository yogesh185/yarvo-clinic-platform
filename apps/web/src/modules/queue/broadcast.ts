import type { SupabaseClient } from "@supabase/supabase-js";

export interface QueueBroadcastPayload {
  queue_id: string;
  current_token: number;
  status: string;
}

export function getPrivateQueueChannelName(tenantId: string, queueId: string): string {
  return `tenant:${tenantId}:queue:${queueId}`;
}

export function buildQueueBroadcastPayload(input: {
  queueId: string;
  currentToken: number;
  status: string;
}): QueueBroadcastPayload {
  // Zero PHI: never include patient names, IDs, or appointment details
  return {
    queue_id: input.queueId,
    current_token: input.currentToken,
    status: input.status,
  };
}

export async function broadcastQueueUpdate(
  client: SupabaseClient,
  tenantId: string,
  payload: QueueBroadcastPayload,
): Promise<void> {
  const channelName = getPrivateQueueChannelName(tenantId, payload.queue_id);
  const channel = client.channel(channelName, { config: { private: true } });
  await channel.send({
    type: "broadcast",
    event: "queue_updated",
    payload,
  });
}
