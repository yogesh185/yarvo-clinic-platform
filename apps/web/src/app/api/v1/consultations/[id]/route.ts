import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { createConsultationService } from "@/modules/consultations/service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("consultation.read");
    const { id } = await context.params;
    const service = createConsultationService(ctx.supabase);
    const data = await service.getById({
      user: ctx.user,
      consultationId: id,
      correlationId: ctx.correlationId,
    });
    return jsonOk(data, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
