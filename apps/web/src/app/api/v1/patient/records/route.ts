import { randomUUID } from "node:crypto";
import { jsonError, jsonOk } from "@/lib/http";
import { getPatientRecordsForUser } from "@/modules/patient-portal/service";

export async function GET() {
  const requestId = randomUUID();
  try {
    const result = await getPatientRecordsForUser();
    return jsonOk(result, { requestId });
  } catch (err) {
    return jsonError(err);
  }
}
