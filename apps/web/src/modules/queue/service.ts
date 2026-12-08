import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import { recordAuditEvent } from "@/modules/audit/service";
import {
  broadcastQueueUpdate,
  buildQueueBroadcastPayload,
  getPrivateQueueChannelName,
} from "./broadcast";
import {
  createSupabaseQueueRepository,
  type PublicQueueStatusDto,
  type QueueRepository,
} from "./repository";

export class QueueService {
  constructor(
    private readonly repo: QueueRepository,
    private readonly realtimeClient?: SupabaseClient,
    private readonly auditClient?: SupabaseClient,
  ) {}

  async getCurrent(tenantId: string) {
    return this.repo.getCurrentQueue(tenantId);
  }

  async callNext(params: {
    tenantId: string;
    queueId: string;
    actorUserId: string;
    correlationId: string;
  }) {
    const result = await this.repo.callNextTx(params.tenantId, params.queueId, params.actorUserId);

    const payload = buildQueueBroadcastPayload({
      queueId: result.queue_id,
      currentToken: result.current_token,
      status: result.status,
    });

    if (this.realtimeClient) {
      await broadcastQueueUpdate(this.realtimeClient, params.tenantId, payload);
    }

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.tenantId,
        actorUserId: params.actorUserId,
        action: "queue.token_called",
        resourceType: "queue",
        resourceId: params.queueId,
        correlationId: params.correlationId,
        metadata: { tokenNumber: result.current_token },
      });
    }

    return payload;
  }

  async pause(params: { tenantId: string; queueId: string; actorUserId: string; correlationId: string }) {
    await this.repo.updateQueueStatus(params.tenantId, params.queueId, "paused", params.actorUserId);
    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.tenantId,
        actorUserId: params.actorUserId,
        action: "queue.paused",
        resourceType: "queue",
        resourceId: params.queueId,
        correlationId: params.correlationId,
      });
    }
    return { queueId: params.queueId, status: "paused" };
  }

  async resume(params: { tenantId: string; queueId: string; actorUserId: string; correlationId: string }) {
    await this.repo.updateQueueStatus(params.tenantId, params.queueId, "active", params.actorUserId);
    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.tenantId,
        actorUserId: params.actorUserId,
        action: "queue.resumed",
        resourceType: "queue",
        resourceId: params.queueId,
        correlationId: params.correlationId,
      });
    }
    return { queueId: params.queueId, status: "active" };
  }

  async recall(params: { tenantId: string; queueId: string; actorUserId: string }) {
    const res = await this.repo.recallCurrent(params.tenantId, params.queueId, params.actorUserId);
    if (this.realtimeClient) {
      await broadcastQueueUpdate(
        this.realtimeClient,
        params.tenantId,
        buildQueueBroadcastPayload({
          queueId: params.queueId,
          currentToken: res.currentToken,
          status: res.status,
        }),
      );
    }
    return res;
  }

  async skip(params: { tenantId: string; queueId: string; entryId: string; actorUserId: string }) {
    await this.repo.skipEntry(params.tenantId, params.queueId, params.entryId, params.actorUserId);
    return { skipped: true };
  }

  async getPublicStatus(publicToken: string, todayIstDate?: string): Promise<PublicQueueStatusDto> {
    if (!publicToken || publicToken.length < 16) {
      throw new AppError("INVALID_QUEUE_TOKEN", "Invalid queue token.", 404);
    }

    const status = await this.repo.getPublicTokenStatus(publicToken);
    if (!status) {
      throw new AppError("QUEUE_TOKEN_NOT_FOUND", "Queue token not found.", 404);
    }

    // Expire public token after the visit day (IST)
    const currentIstDate =
      todayIstDate ??
      new Date(Date.now() + (5 * 60 + 30) * 60 * 1000).toISOString().slice(0, 10);

    if (status.queueDate < currentIstDate) {
      throw new AppError("QUEUE_TOKEN_EXPIRED", "This queue tracker has expired.", 410);
    }

    return {
      clinicName: status.clinicName,
      tokenNumber: status.tokenNumber,
      currentToken: status.currentToken,
      estimatedWaitMinutes: Math.max(0, status.aheadCount * status.avgWaitMinutes),
      queueStatus: status.queueStatus,
      entryStatus: status.entryStatus,
      instructions: status.instructions,
      channelName: getPrivateQueueChannelName(status.tenantId, status.queueId),
    };
  }
}

export function createQueueService(client: SupabaseClient) {
  return new QueueService(createSupabaseQueueRepository(client), client, client);
}
