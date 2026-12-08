import type { SupabaseClient } from "@supabase/supabase-js";
import { autoAdjustBrandColor, isAccessibleOnWhite } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { recordAuditEvent } from "@/modules/audit/service";
import {
  addDoctorsWithDefaultSchedule,
  getOnboardingState,
  markOnboardingCompleted,
  replaceClinicServices,
  upsertClinicBranding,
  upsertClinicProfile,
  upsertWorkingHours,
} from "./repository";

export async function fetchClinicOnboarding(client: SupabaseClient, tenantId: string) {
  return getOnboardingState(client, tenantId);
}

export function resolveAccessibleBrandColor(hex: string, autoAdjust: boolean): string {
  if (isAccessibleOnWhite(hex)) {
    return hex.toUpperCase();
  }
  if (autoAdjust) {
    return autoAdjustBrandColor(hex);
  }
  throw new AppError(
    "INVALID_BRAND_COLOR",
    "Brand color fails WCAG 4.5:1 contrast ratio on white. Enable auto-adjust or choose a darker shade.",
    400,
  );
}

export async function saveProfileStep(params: {
  client: SupabaseClient;
  tenantId: string;
  actorUserId: string;
  correlationId: string;
  input: Parameters<typeof upsertClinicProfile>[2];
}) {
  await upsertClinicProfile(params.client, params.tenantId, params.input);
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "clinic.profile_updated",
    resourceType: "clinic_profile",
    correlationId: params.correlationId,
  });
}

export async function saveBrandingStep(params: {
  client: SupabaseClient;
  tenantId: string;
  actorUserId: string;
  correlationId: string;
  primaryColor: string;
  autoAdjustColor: boolean;
  websitePublished: boolean;
}) {
  const safeColor = resolveAccessibleBrandColor(params.primaryColor, params.autoAdjustColor);
  await upsertClinicBranding(params.client, params.tenantId, {
    primaryColor: safeColor,
    websitePublished: params.websitePublished,
  });
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "clinic.branding_updated",
    resourceType: "clinic_branding",
    correlationId: params.correlationId,
    metadata: { primaryColor: safeColor, websitePublished: params.websitePublished },
  });
  return { primaryColor: safeColor };
}

export async function saveServicesStep(params: {
  client: SupabaseClient;
  tenantId: string;
  actorUserId: string;
  correlationId: string;
  services: Parameters<typeof replaceClinicServices>[2];
}) {
  await replaceClinicServices(params.client, params.tenantId, params.services);
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "clinic.services_updated",
    resourceType: "clinic_service",
    correlationId: params.correlationId,
    metadata: { count: params.services.length },
  });
}

export async function saveWorkingHoursStep(params: {
  client: SupabaseClient;
  tenantId: string;
  branchId: string;
  actorUserId: string;
  correlationId: string;
  hours: Parameters<typeof upsertWorkingHours>[3];
}) {
  await upsertWorkingHours(params.client, params.tenantId, params.branchId, params.hours);
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "clinic.working_hours_updated",
    resourceType: "clinic_working_hours",
    correlationId: params.correlationId,
  });
}

export async function saveDoctorsStep(params: {
  client: SupabaseClient;
  tenantId: string;
  branchId: string;
  actorUserId: string;
  correlationId: string;
  doctors: Parameters<typeof addDoctorsWithDefaultSchedule>[3];
}) {
  await addDoctorsWithDefaultSchedule(params.client, params.tenantId, params.branchId, params.doctors);
  await markOnboardingCompleted(params.client, params.tenantId);
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "clinic.onboarding_completed",
    resourceType: "tenant",
    resourceId: params.tenantId,
    correlationId: params.correlationId,
  });
}
