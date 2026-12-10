import { NextRequest } from "next/server";
import { serviceItemSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { addClinicService, fetchClinicServices } from "@/modules/clinics/service";

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.read");
    const services = await fetchClinicServices(ctx.supabase, ctx.user.tenantId);
    return jsonOk({ services }, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.update");
    const body = await request.json();
    const parsed = serviceItemSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid service payload.", 400);
    }

    const service = await addClinicService({
      client: ctx.supabase,
      tenantId: ctx.user.tenantId,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
      input: parsed.data,
    });

    return jsonOk(service, { requestId: ctx.correlationId }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
