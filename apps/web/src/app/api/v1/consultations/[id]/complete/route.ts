import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createConsultationService } from "@/modules/consultations/service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("consultation.update");
    const { id } = await context.params;
    const service = createConsultationService(ctx.supabase);
    const result = await service.complete({
      user: ctx.user,
      consultationId: id,
      correlationId: ctx.correlationId,
    });
    return jsonOk(result, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
