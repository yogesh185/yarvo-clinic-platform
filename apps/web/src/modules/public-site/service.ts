import { unstable_cache } from "next/cache";
import { AppError } from "@/lib/errors";
import { createSupabaseAdminClient } from "@/infrastructure/supabase/server";
import { toPublicClinicDto, type PublicClinicDto } from "./allowlist";
import { getPublicClinicCacheTag } from "./hostResolver";

async function fetchPublicClinicFromDb(slug: string): Promise<PublicClinicDto | null> {
  const admin = createSupabaseAdminClient();

  const { data: tenant, error: tenantErr } = await admin
    .from("tenants")
    .select("id, name, slug, specialty, status")
    .eq("slug", slug.toLowerCase())
    .eq("status", "active")
    .maybeSingle();

  if (tenantErr || !tenant) {
    return null;
  }

  const tenantId = tenant.id as string;
  const [profileRes, brandingRes, bookingRes, branchRes, servicesRes, doctorsRes, hoursRes] =
    await Promise.all([
      admin.from("clinic_profiles").select("*").eq("tenant_id", tenantId).maybeSingle(),
      admin.from("clinic_branding").select("primary_color, website_published").eq("tenant_id", tenantId).maybeSingle(),
      admin.from("clinic_booking_settings").select("auto_confirm").eq("tenant_id", tenantId).maybeSingle(),
      admin.from("branches").select("id").eq("tenant_id", tenantId).eq("is_primary", true).maybeSingle(),
      admin
        .from("clinic_services")
        .select("id, name, description, duration_minutes, clinic_service_prices(amount_paise)")
        .eq("tenant_id", tenantId)
        .eq("is_active", true),
      admin
        .from("doctors")
        .select("id, full_name, qualification, specialty, bio")
        .eq("tenant_id", tenantId)
        .eq("is_active", true),
      admin
        .from("clinic_working_hours")
        .select("day_of_week, opens_at, closes_at, is_closed")
        .eq("tenant_id", tenantId)
        .order("day_of_week", { ascending: true }),
    ]);

  return toPublicClinicDto({
    slug: tenant.slug as string,
    name: tenant.name as string,
    specialty: (tenant.specialty as string | null) ?? null,
    profile: profileRes.data,
    branding: brandingRes.data,
    bookingSettings: bookingRes.data,
    primaryBranchId: (branchRes.data?.id as string | undefined) ?? null,
    services: servicesRes.data ?? [],
    doctors: doctorsRes.data ?? [],
    workingHours: hoursRes.data ?? [],
  });
}

export async function getCachedPublicClinic(slug: string): Promise<PublicClinicDto | null> {
  const normalized = slug.toLowerCase();
  const cachedFn = unstable_cache(
    () => fetchPublicClinicFromDb(normalized),
    [`public-clinic:${normalized}`],
    {
      tags: [getPublicClinicCacheTag(normalized)],
      revalidate: 300,
    },
  );
  return cachedFn();
}

export async function resolvePublicTenantIdBySlug(slug: string): Promise<{ tenantId: string; branchId: string }> {
  const admin = createSupabaseAdminClient();
  const { data: tenant, error } = await admin
    .from("tenants")
    .select("id")
    .eq("slug", slug.toLowerCase())
    .eq("status", "active")
    .maybeSingle();

  if (error || !tenant) {
    throw new AppError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  }

  const { data: branch } = await admin
    .from("branches")
    .select("id")
    .eq("tenant_id", tenant.id)
    .eq("is_primary", true)
    .maybeSingle();

  if (!branch) {
    throw new AppError("BRANCH_NOT_FOUND", "Clinic branch unavailable.", 404);
  }

  return { tenantId: tenant.id as string, branchId: branch.id as string };
}
