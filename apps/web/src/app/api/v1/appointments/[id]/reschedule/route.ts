import { NextRequest } from "next/server";
import { rescheduleAppointmentSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createAppointmentService } from "@/modules/appointments/service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("appointment.update");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = rescheduleAppointmentSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid reschedule.", 400);
    }

    const service = createAppointmentService(ctx.supabase);
    const result = await service.reschedule({
      tenantId: ctx.user.tenantId,
      appointmentId: id,
      startsAt: parsed.data.startsAt,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
      reason: parsed.data.reason,
    });

    return jsonOk(result, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
