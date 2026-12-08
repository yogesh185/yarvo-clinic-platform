import { NextRequest } from "next/server";
import { cancelAppointmentSchema } from "@yarvo/validation";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createAppointmentService } from "@/modules/appointments/service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("appointment.cancel");
    const { id } = await context.params;
    const rawBody = await request.json().catch(() => ({}));
    const parsed = cancelAppointmentSchema.safeParse(rawBody);
    const reason = parsed.success ? parsed.data.reason : "";

    const service = createAppointmentService(ctx.supabase);
    const result = await service.cancel({
      tenantId: ctx.user.tenantId,
      appointmentId: id,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
      reason,
    });

    return jsonOk(result, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
