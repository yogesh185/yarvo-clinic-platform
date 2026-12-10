import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/http";
import { cancelAppointmentForPatient } from "@/modules/patient-portal/service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const requestId = randomUUID();
  try {
    const { id } = await context.params;
    const result = await cancelAppointmentForPatient(id, requestId);
    return jsonOk(result, { requestId });
  } catch (err) {
    return jsonError(err);
  }
}
