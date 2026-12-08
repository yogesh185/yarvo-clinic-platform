import { NextRequest } from "next/server";
import { availabilityQuerySchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createAppointmentService } from "@/modules/appointments/service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("appointment.read");
    const url = new URL(request.url);
    const parsed = availabilityQuerySchema.safeParse({
      doctorId: url.searchParams.get("doctorId"),
      serviceId: url.searchParams.get("serviceId"),
      branchId: url.searchParams.get("branchId"),
      date: url.searchParams.get("date"),
    });

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid query.", 400);
    }

    const service = createAppointmentService(ctx.supabase);
    const slots = await service.getAvailability(ctx.user.tenantId, parsed.data);
    return jsonOk({ slots }, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
