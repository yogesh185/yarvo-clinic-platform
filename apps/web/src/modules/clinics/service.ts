import { revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { autoAdjustBrandColor, isAccessibleOnWhite } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { recordAuditEvent } from "@/modules/audit/service";
import { getPublicClinicCacheTag } from "@/modules/public-site/hostResolver";
import {
  addDoctorsWithDefaultSchedule,
  createSingleDoctor,
  createSingleService,
  getClinicSettingsState,
  getOnboardingState,
  getTenantSlug,
  listDoctorsWithSchedules,
  listServicesWithPrices,
  markOnboardingCompleted,
  replaceClinicServices,
  replaceDoctorSchedules,
  updateDoctorRecord,
  updateServiceRecord,
  upsertBookingSettings,
  upsertClinicBranding,
  upsertClinicProfile,
  upsertWorkingHours,
} from "./repository";

async function invalidatePublicClinicCache(client: SupabaseClient, tenantId: string) {
  try {
    const slug = await getTenantSlug(client, tenantId);
    if (slug) {
      revalidateTag(getPublicClinicCacheTag(slug));
    }
  } catch {
    // Ignore outside Next.js request/cache context (e.g. unit tests)
  }
}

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
  await invalidatePublicClinicCache(params.client, params.tenantId);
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
  await invalidatePublicClinicCache(params.client, params.tenantId);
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
  await invalidatePublicClinicCache(params.client, params.tenantId);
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
  await invalidatePublicClinicCache(params.client, params.tenantId);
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
  await invalidatePublicClinicCache(params.client, params.tenantId);
}

export async function fetchClinicSettings(client: SupabaseClient, tenantId: string) {
  return getClinicSettingsState(client, tenantId);
}

export async function saveBookingSettings(params: {
  client: SupabaseClient;
  tenantId: string;
  actorUserId: string;
  correlationId: string;
  input: Parameters<typeof upsertBookingSettings>[2];
}) {
  await upsertBookingSettings(params.client, params.tenantId, params.input);
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "clinic.booking_settings_updated",
    resourceType: "clinic_booking_settings",
    correlationId: params.correlationId,
  });
  await invalidatePublicClinicCache(params.client, params.tenantId);
}

export async function fetchClinicDoctors(client: SupabaseClient, tenantId: string) {
  return listDoctorsWithSchedules(client, tenantId);
}

export async function addClinicDoctor(params: {
  client: SupabaseClient;
  tenantId: string;
  branchId: string;
  actorUserId: string;
  correlationId: string;
  input: Parameters<typeof createSingleDoctor>[3];
}) {
  const doctor = await createSingleDoctor(params.client, params.tenantId, params.branchId, params.input);
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "doctor.created",
    resourceType: "doctor",
    resourceId: doctor.id as string,
    correlationId: params.correlationId,
  });
  await invalidatePublicClinicCache(params.client, params.tenantId);
  return doctor;
}

export async function updateClinicDoctor(params: {
  client: SupabaseClient;
  tenantId: string;
  doctorId: string;
  branchId?: string | undefined;
  actorUserId: string;
  correlationId: string;
  patch: Parameters<typeof updateDoctorRecord>[3];
  schedules?: Parameters<typeof replaceDoctorSchedules>[4] | undefined;
}) {
  const doctor = await updateDoctorRecord(params.client, params.tenantId, params.doctorId, params.patch);
  if (params.schedules && params.branchId) {
    await replaceDoctorSchedules(
      params.client,
      params.tenantId,
      params.doctorId,
      params.branchId,
      params.schedules,
    );
  }
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "doctor.updated",
    resourceType: "doctor",
    resourceId: params.doctorId,
    correlationId: params.correlationId,
  });
  await invalidatePublicClinicCache(params.client, params.tenantId);
  return doctor;
}

export async function fetchClinicServices(client: SupabaseClient, tenantId: string) {
  return listServicesWithPrices(client, tenantId);
}

export async function addClinicService(params: {
  client: SupabaseClient;
  tenantId: string;
  actorUserId: string;
  correlationId: string;
  input: Parameters<typeof createSingleService>[2];
}) {
  const svc = await createSingleService(params.client, params.tenantId, params.input);
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "service.created",
    resourceType: "clinic_service",
    resourceId: svc.id as string,
    correlationId: params.correlationId,
  });
  await invalidatePublicClinicCache(params.client, params.tenantId);
  return svc;
}

export async function updateClinicService(params: {
  client: SupabaseClient;
  tenantId: string;
  serviceId: string;
  actorUserId: string;
  correlationId: string;
  patch: Parameters<typeof updateServiceRecord>[3];
}) {
  const svc = await updateServiceRecord(params.client, params.tenantId, params.serviceId, params.patch);
  await recordAuditEvent(params.client, {
    tenantId: params.tenantId,
    actorUserId: params.actorUserId,
    action: "service.updated",
    resourceType: "clinic_service",
    resourceId: params.serviceId,
    correlationId: params.correlationId,
  });
  await invalidatePublicClinicCache(params.client, params.tenantId);
  return svc;
}
