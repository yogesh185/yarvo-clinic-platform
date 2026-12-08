import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createQueueService } from "@/modules/queue/service";

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("appointment.read");
    const service = createQueueService(ctx.supabase);
    const data = await service.getCurrent(ctx.user.tenantId);
    return jsonOk(data, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
