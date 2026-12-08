import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createAppointmentService } from "@/modules/appointments/service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("appointment.update");
    const { id } = await context.params;
    const service = createAppointmentService(ctx.supabase);
    const result = await service.complete({
      tenantId: ctx.user.tenantId,
      appointmentId: id,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
    });
    return jsonOk(result, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
