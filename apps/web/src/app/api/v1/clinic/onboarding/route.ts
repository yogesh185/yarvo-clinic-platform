import { NextRequest } from "next/server";
import { z } from "zod";
import {
  clinicProfileStepSchema,
  clinicServicesStepSchema,
  doctorsStepSchema,
  SPECIALTY_PRESETS,
  workingHoursStepSchema,
} from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import {
  fetchClinicOnboarding,
  saveBrandingStep,
  saveDoctorsStep,
  saveProfileStep,
  saveServicesStep,
  saveWorkingHoursStep,
} from "@/modules/clinics/service";

const brandingPayloadSchema = z.object({
  step: z.literal("branding"),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  autoAdjustColor: z.boolean().default(false),
  websitePublished: z.boolean().default(false),
});

const onboardingPostSchema = z.discriminatedUnion("step", [
  clinicProfileStepSchema.extend({ step: z.literal("profile") }),
  brandingPayloadSchema,
  clinicServicesStepSchema.extend({ step: z.literal("services") }),
  workingHoursStepSchema.extend({ step: z.literal("working_hours"), branchId: z.string().uuid() }),
  doctorsStepSchema.extend({ step: z.literal("doctors"), branchId: z.string().uuid() }),
]);

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.read");
    const state = await fetchClinicOnboarding(ctx.supabase, ctx.user.tenantId);
    const specialty = (state.tenant.specialty ?? "dental") as keyof typeof SPECIALTY_PRESETS;
    return jsonOk(
      {
        ...state,
        presets: SPECIALTY_PRESETS[specialty] ?? SPECIALTY_PRESETS.dental,
      },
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
    const parsed = onboardingPostSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid onboarding input.", 400);
    }

    const payload = parsed.data;
    switch (payload.step) {
      case "profile":
        await saveProfileStep({
          client: ctx.supabase,
          tenantId: ctx.user.tenantId,
          actorUserId: ctx.user.userId,
          correlationId: ctx.correlationId,
          input: { ...payload, onboardingStep: 2 },
        });
        return jsonOk({ savedStep: "profile" }, { requestId: ctx.correlationId });

      case "branding": {
        const result = await saveBrandingStep({
          client: ctx.supabase,
          tenantId: ctx.user.tenantId,
          actorUserId: ctx.user.userId,
          correlationId: ctx.correlationId,
          primaryColor: payload.primaryColor,
          autoAdjustColor: payload.autoAdjustColor,
          websitePublished: payload.websitePublished,
        });
        return jsonOk({ savedStep: "branding", ...result }, { requestId: ctx.correlationId });
      }

      case "services":
        await saveServicesStep({
          client: ctx.supabase,
          tenantId: ctx.user.tenantId,
          actorUserId: ctx.user.userId,
          correlationId: ctx.correlationId,
          services: payload.services,
        });
        return jsonOk({ savedStep: "services" }, { requestId: ctx.correlationId });

      case "working_hours":
        await saveWorkingHoursStep({
          client: ctx.supabase,
          tenantId: ctx.user.tenantId,
          branchId: payload.branchId,
          actorUserId: ctx.user.userId,
          correlationId: ctx.correlationId,
          hours: payload.hours,
        });
        return jsonOk({ savedStep: "working_hours" }, { requestId: ctx.correlationId });

      case "doctors":
        await saveDoctorsStep({
          client: ctx.supabase,
          tenantId: ctx.user.tenantId,
          branchId: payload.branchId,
          actorUserId: ctx.user.userId,
          correlationId: ctx.correlationId,
          doctors: payload.doctors,
        });
        return jsonOk({ savedStep: "doctors", completed: true }, { requestId: ctx.correlationId });
    }
  } catch (err) {
    return jsonError(err);
  }
}
