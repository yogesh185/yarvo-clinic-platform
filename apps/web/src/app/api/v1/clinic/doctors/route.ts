import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import { addClinicDoctor, fetchClinicDoctors, fetchClinicOnboarding } from "@/modules/clinics/service";

const createDoctorSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  qualification: z.string().trim().min(2).max(120),
  specialty: z.string().trim().min(2).max(120),
  registrationNumber: z.string().trim().max(60).default(""),
  bio: z.string().trim().max(1000).default(""),
  slotDurationMinutes: z.coerce.number().int().min(5).max(120).default(20),
  branchId: z.string().uuid().optional(),
});

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.read");
    const [doctors, onboarding] = await Promise.all([
      fetchClinicDoctors(ctx.supabase, ctx.user.tenantId),
      fetchClinicOnboarding(ctx.supabase, ctx.user.tenantId),
    ]);
    return jsonOk(
      { doctors, primaryBranchId: onboarding.primaryBranch?.id ?? null },
      { requestId: ctx.correlationId },
    );
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.update");
    const body = await request.json();
    const parsed = createDoctorSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid doctor details.", 400);
    }

    let branchId = parsed.data.branchId;
    if (!branchId) {
      const onboarding = await fetchClinicOnboarding(ctx.supabase, ctx.user.tenantId);
      branchId = onboarding.primaryBranch?.id;
    }
    if (!branchId) {
      throw new AppError("BRANCH_NOT_FOUND", "Primary clinic branch not found.", 404);
    }

    const doctor = await addClinicDoctor({
      client: ctx.supabase,
      tenantId: ctx.user.tenantId,
      branchId,
      actorUserId: ctx.user.userId,
      correlationId: ctx.correlationId,
      input: parsed.data,
    });

    return jsonOk(doctor, { requestId: ctx.correlationId }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
