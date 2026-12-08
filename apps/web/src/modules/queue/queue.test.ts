import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { buildQueueBroadcastPayload, getPrivateQueueChannelName } from "./broadcast";
import type { QueueRepository } from "./repository";
import { QueueService } from "./service";

function createInMemoryQueueRepo(options?: {
  status?: "active" | "paused" | "closed";
  queueDate?: string;
}): QueueRepository {
  let queueStatus = options?.status ?? "active";
  let currentToken = 0;
  const entries = [
    { id: "e1", token_number: 1, position: 1, status: "waiting", public_token: "tok_1_unguessable_abcdef" },
    { id: "e2", token_number: 2, position: 2, status: "waiting", public_token: "tok_2_unguessable_abcdef" },
    { id: "e3", token_number: 3, position: 3, status: "waiting", public_token: "tok_3_unguessable_abcdef" },
  ];

  return {
    async getCurrentQueue() {
      return {
        queue: {
          id: "q1",
          status: queueStatus,
          current_token: currentToken,
          avg_wait_minutes: 15,
          instructions: "Wait in lobby",
        },
        entries,
      };
    },
    async callNextTx(_tenantId, queueId) {
      if (queueStatus === "paused") {
        throw new AppError("QUEUE_PAUSED", "Queue is currently paused.", 409);
      }
      const next = entries.find((e) => e.status === "waiting");
      if (!next) {
        throw new AppError("QUEUE_EMPTY", "No waiting patients in queue.", 404);
      }
      next.status = "called";
      currentToken = next.token_number;
      return {
        queue_id: queueId,
        entry_id: next.id,
        current_token: next.token_number,
        status: queueStatus,
      };
    },
    async updateQueueStatus(_t, _q, status) {
      queueStatus = status;
    },
    async recallCurrent() {
      return { currentToken, status: queueStatus };
    },
    async skipEntry(_t, _q, entryId) {
      const e = entries.find((x) => x.id === entryId);
      if (e) e.status = "skipped";
    },
    async getPublicTokenStatus(publicToken) {
      const entry = entries.find((e) => e.public_token === publicToken);
      if (!entry) return null;
      return {
        clinicName: "Sharma Dental",
        tenantId: "t1",
        queueId: "q1",
        queueDate: options?.queueDate ?? "2026-12-08",
        tokenNumber: entry.token_number,
        currentToken,
        aheadCount: entries.filter((e) => e.status === "waiting" && e.position < entry.position).length,
        avgWaitMinutes: 15,
        queueStatus,
        entryStatus: entry.status,
        instructions: "Wait in lobby",
      };
    },
  };
}

describe("Live Queue Engine (M6)", () => {
  it("two simultaneous call-next requests advance exactly two distinct tokens", async () => {
    const service = new QueueService(createInMemoryQueueRepo());
    const [r1, r2] = await Promise.all([
      service.callNext({ tenantId: "t1", queueId: "q1", actorUserId: "u1", correlationId: "c1" }),
      service.callNext({ tenantId: "t1", queueId: "q1", actorUserId: "u2", correlationId: "c2" }),
    ]);

    expect(new Set([r1.current_token, r2.current_token]).size).toBe(2);
    expect([r1.current_token, r2.current_token].sort()).toEqual([1, 2]);
  });

  it("paused queue rejects call-next", async () => {
    const service = new QueueService(createInMemoryQueueRepo({ status: "paused" }));
    await expect(
      service.callNext({ tenantId: "t1", queueId: "q1", actorUserId: "u1", correlationId: "c1" }),
    ).rejects.toMatchObject({ code: "QUEUE_PAUSED", statusCode: 409 });
  });

  it("contains zero PHI/patient names in broadcast payload and public queue response", async () => {
    const payload = buildQueueBroadcastPayload({ queueId: "q1", currentToken: 4, status: "active" });
    expect(Object.keys(payload)).toEqual(["queue_id", "current_token", "status"]);
    expect(getPrivateQueueChannelName("t1", "q1")).toBe("tenant:t1:queue:q1");

    const service = new QueueService(createInMemoryQueueRepo({ queueDate: "2026-12-08" }));
    const pub = await service.getPublicStatus("tok_2_unguessable_abcdef", "2026-12-08");
    expect((pub as unknown as Record<string, unknown>).patientName).toBeUndefined();
    expect((pub as unknown as Record<string, unknown>).full_name).toBeUndefined();
    expect(pub.tokenNumber).toBe(2);
  });

  it("rejects expired public queue tokens after visit day", async () => {
    const service = new QueueService(createInMemoryQueueRepo({ queueDate: "2026-12-07" }));
    await expect(
      service.getPublicStatus("tok_1_unguessable_abcdef", "2026-12-08"),
    ).rejects.toMatchObject({ code: "QUEUE_TOKEN_EXPIRED", statusCode: 410 });
  });
});
