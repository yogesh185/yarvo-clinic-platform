import { NextRequest } from "next/server";
import { addDiagnosisSchema } from "@yarvo/validation";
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
    const parsed = addDiagnosisSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid diagnosis input.",
        400,
      );
    }

    const service = createConsultationService(ctx.supabase);
    const diagnosis = await service.addDiagnosis({
      user: ctx.user,
      consultationId: id,
      correlationId: ctx.correlationId,
      input: parsed.data,
    });

    return jsonOk(
      {
        id: diagnosis.id,
        icd10_code: parsed.data.icd10Code,
        label: parsed.data.label,
        is_primary: parsed.data.isPrimary,
      },
      { requestId: ctx.correlationId },
      201,
    );
  } catch (err) {
    return jsonError(err);
  }
}
