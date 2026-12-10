import { NextRequest } from "next/server";
import { z } from "zod";
import { clinicProfileStepSchema, workingHoursStepSchema } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { jsonError, jsonOk } from "@/lib/http";
import { requireAuthorizedContext } from "@/modules/auth/context";
import {
  fetchClinicSettings,
  saveBookingSettings,
  saveBrandingStep,
  saveProfileStep,
  saveWorkingHoursStep,
} from "@/modules/clinics/service";

const patchSettingsSchema = z.discriminatedUnion("section", [
  clinicProfileStepSchema.extend({ section: z.literal("profile") }),
  z.object({
    section: z.literal("branding"),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    autoAdjustColor: z.boolean().default(true),
    websitePublished: z.boolean().default(false),
  }),
  workingHoursStepSchema.extend({
    section: z.literal("working_hours"),
    branchId: z.string().uuid(),
  }),
  z.object({
    section: z.literal("booking"),
    autoConfirm: z.boolean(),
    minAdvanceMinutes: z.coerce.number().int().min(0).max(1440),
    maxAdvanceDays: z.coerce.number().int().min(1).max(180),
    bufferMinutes: z.coerce.number().int().min(0).max(60),
  }),
]);

export async function GET() {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.read");
    const settings = await fetchClinicSettings(ctx.supabase, ctx.user.tenantId);
    return jsonOk(settings, { requestId: ctx.correlationId });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuthorizedContext("clinic.settings.update");
    const body = await request.json();
    const parsed = patchSettingsSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid settings input.", 400);
    }

    const payload = parsed.data;
    switch (payload.section) {
      case "profile":
        await saveProfileStep({
          client: ctx.supabase,
          tenantId: ctx.user.tenantId,
          actorUserId: ctx.user.userId,
          correlationId: ctx.correlationId,
          input: { ...payload, onboardingStep: 6 },
        });
        return jsonOk({ saved: true }, { requestId: ctx.correlationId });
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
        return jsonOk(result, { requestId: ctx.correlationId });
      }
      case "working_hours":
        await saveWorkingHoursStep({
          client: ctx.supabase,
          tenantId: ctx.user.tenantId,
          branchId: payload.branchId,
          actorUserId: ctx.user.userId,
          correlationId: ctx.correlationId,
          hours: payload.hours,
        });
        return jsonOk({ saved: true }, { requestId: ctx.correlationId });
      case "booking":
        await saveBookingSettings({
          client: ctx.supabase,
          tenantId: ctx.user.tenantId,
          actorUserId: ctx.user.userId,
          correlationId: ctx.correlationId,
          input: {
            autoConfirm: payload.autoConfirm,
            minAdvanceMinutes: payload.minAdvanceMinutes,
            maxAdvanceDays: payload.maxAdvanceDays,
            bufferMinutes: payload.bufferMinutes,
          },
        });
        return jsonOk({ saved: true }, { requestId: ctx.correlationId });
    }
  } catch (err) {
    return jsonError(err);
  }
}
