import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createQueueService } from "@/modules/queue/service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("appointment.update");
    const { id } = await context.params;
    const service = createQueueService(ctx.supabase);
    const result = await service.callNext({
      tenantId: ctx.user.tenantId,
      queueId: id,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
    });
    return jsonOk(result, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
