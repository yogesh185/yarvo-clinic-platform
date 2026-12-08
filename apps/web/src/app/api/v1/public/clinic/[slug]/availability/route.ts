import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { createSupabaseAdminClient } from "@/infrastructure/supabase/server";
import { createAppointmentService } from "@/modules/appointments/service";
import { resolvePublicTenantIdBySlug } from "@/modules/public-site/service";

const publicAvailabilitySchema = z.object({
  doctorId: z.string().uuid(),
  serviceId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const url = new URL(request.url);
    const parsed = publicAvailabilitySchema.safeParse({
      doctorId: url.searchParams.get("doctorId"),
      serviceId: url.searchParams.get("serviceId"),
      date: url.searchParams.get("date"),
    });

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid availability parameters.", 400);
    }

    const { tenantId, branchId } = await resolvePublicTenantIdBySlug(slug);
    const service = createAppointmentService(createSupabaseAdminClient());
    const slots = await service.getAvailability(tenantId, {
      ...parsed.data,
      branchId,
    });

    return jsonOk({ slots });
  } catch (err) {
    return jsonError(err);
  }
}
