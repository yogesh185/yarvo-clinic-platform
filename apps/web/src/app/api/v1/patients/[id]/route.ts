import { NextRequest } from "next/server";
import { updatePatientSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { editPatientProfile, viewPatientProfile } from "@/modules/patients/service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("patient.read");
    const { id } = await context.params;
    const patient = await viewPatientProfile({
      client: ctx.supabase,
      user: ctx.user,
      patientId: id,
      correlationId: ctx.correlationId,
    });
    return jsonOk(patient, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("patient.update");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updatePatientSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid update.", 400);
    }

    await editPatientProfile({
      client: ctx.supabase,
      user: ctx.user,
      patientId: id,
      correlationId: ctx.correlationId,
      input: parsed.data,
    });
    return jsonOk({ updated: true }, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
