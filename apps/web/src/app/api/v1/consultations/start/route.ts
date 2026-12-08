import { NextRequest } from "next/server";
import { startConsultationSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createConsultationService } from "@/modules/consultations/service";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("consultation.create");
    const body = await request.json();
    const parsed = startConsultationSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Valid appointmentId is required.", 400);
    }

    const service = createConsultationService(ctx.supabase);
    const started = await service.start({
      user: ctx.user,
      appointmentId: parsed.data.appointmentId,
      correlationId: ctx.correlationId,
    });

    return jsonOk(started, { requestId: ctx.correlationId }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
