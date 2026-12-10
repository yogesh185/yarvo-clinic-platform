import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { updateClinicService } from "@/modules/clinics/service";

const updateServiceSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  durationMinutes: z.coerce.number().int().min(5).max(240).optional(),
  amountPaise: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.update");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateServiceSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid service update.", 400);
    }

    const updated = await updateClinicService({
      client: ctx.supabase,
      tenantId: ctx.user.tenantId,
      serviceId: id,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
      patch: parsed.data,
    });

    return jsonOk(updated, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
