import { NextRequest } from "next/server";
import { appendClinicalNoteSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createConsultationService } from "@/modules/consultations/service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("consultation.update");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = appendClinicalNoteSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid note.", 400);
    }

    const service = createConsultationService(ctx.supabase);
    const note = await service.appendNote({
      user: ctx.user,
      consultationId: id,
      correlationId: ctx.correlationId,
      input: parsed.data,
    });
    return jsonOk(note, { requestId: ctx.correlationId }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
