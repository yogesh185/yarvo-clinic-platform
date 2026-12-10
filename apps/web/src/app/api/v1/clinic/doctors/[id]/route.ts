import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { fetchClinicOnboarding, updateClinicDoctor } from "@/modules/clinics/service";

const scheduleItemSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  slotDurationMinutes: z.coerce.number().int().min(5).max(120).default(20),
  isActive: z.boolean().default(true),
});

const updateDoctorSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  qualification: z.string().trim().min(2).max(120).optional(),
  specialty: z.string().trim().min(2).max(120).optional(),
  registrationNumber: z.string().trim().max(60).optional(),
  bio: z.string().trim().max(1000).optional(),
  isActive: z.boolean().optional(),
  branchId: z.string().uuid().optional(),
  schedules: z.array(scheduleItemSchema).max(7).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.update");
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateDoctorSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid update payload.", 400);
    }

    let branchId = parsed.data.branchId;
    if (parsed.data.schedules && !branchId) {
      const onboarding = await fetchClinicOnboarding(ctx.supabase, ctx.user.tenantId);
      branchId = onboarding.primaryBranch?.id;
    }

    const updated = await updateClinicDoctor({
      client: ctx.supabase,
      tenantId: ctx.user.tenantId,
      doctorId: id,
      branchId,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
      patch: {
        fullName: parsed.data.fullName,
        qualification: parsed.data.qualification,
        specialty: parsed.data.specialty,
        registrationNumber: parsed.data.registrationNumber,
        bio: parsed.data.bio,
        isActive: parsed.data.isActive,
      },
      schedules: parsed.data.schedules,
    });

    return jsonOk(updated, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}
