import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import {
  getPatientConsentsForUser,
  updatePatientConsentForUser,
} from "@/modules/patient-portal/service";

const updateConsentSchema = z.object({
  tenantId: z.string().uuid(),
  patientId: z.string().uuid(),
  purpose: z.enum(["treatment_and_booking", "appointment_reminders", "whatsapp_updates"]),
  granted: z.boolean(),
});

export async function GET() {
  const requestId = randomUUID();
  try {
    const result = await getPatientConsentsForUser();
    return jsonOk(result, { requestId });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: NextRequest) {
  const requestId = randomUUID();
  try {
    const body = await request.json();
    const parsed = updateConsentSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid consent update.",
        400,
      );
    }

    const result = await updatePatientConsentForUser({
      ...parsed.data,
      correlationId: requestId,
    });
    return jsonOk(result, { requestId });
  } catch (err) {
    return jsonError(err);
  }
}
