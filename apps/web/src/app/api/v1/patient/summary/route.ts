import { randomUUID } from "node:crypto";
import { jsonError, jsonOk } from "@/lib/http";
import { getPatientDashboardSummary } from "@/modules/patient-portal/service";

export async function GET() {
  const requestId = randomUUID();
  try {
    const summary = await getPatientDashboardSummary();
    return jsonOk(summary, { requestId });
  } catch (err) {
    return jsonError(err);
  }
}
