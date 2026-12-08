import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { getCachedPublicClinic } from "@/modules/public-site/service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const clinic = await getCachedPublicClinic(slug);
    if (!clinic) {
      throw new AppError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
    }
    return jsonOk(clinic);
  } catch (err) {
    return jsonError(err);
  }
}
