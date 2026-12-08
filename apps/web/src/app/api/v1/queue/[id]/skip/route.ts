import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createQueueService } from "@/modules/queue/service";

const skipSchema = z.object({ entryId: z.string().uuid() });

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("appointment.update");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = skipSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "entryId is required.", 400);
    }

    const service = createQueueService(ctx.supabase);
    const result = await service.skip({
      tenantId: ctx.user.tenantId,
      queueId: id,
      entryId: parsed.data.entryId,
      actorUserId: ctx.user.userId,
    });
    return jsonOk(result, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
