import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";

export async function getOnboardingState(client: SupabaseClient, tenantId: string) {
  const [tenantRes, profileRes, brandingRes, servicesRes, hoursRes, doctorsRes, branchRes] =
    await Promise.all([
      client.from("tenants").select("id, name, slug, specialty").eq("id", tenantId).single(),
      client.from("clinic_profiles").select("*").eq("tenant_id", tenantId).maybeSingle(),
      client.from("clinic_branding").select("*").eq("tenant_id", tenantId).maybeSingle(),
      client
        .from("clinic_services")
        .select("id, name, description, duration_minutes, is_active, clinic_service_prices(amount_paise)")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: true }),
      client
        .from("clinic_working_hours")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("day_of_week", { ascending: true }),
      client
        .from("doctors")
        .select("id, full_name, qualification, specialty, registration_number, is_active")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: true }),
      client
        .from("branches")
        .select("id, name, is_primary")
        .eq("tenant_id", tenantId)
        .eq("is_primary", true)
        .maybeSingle(),
    ]);

  if (tenantRes.error || !tenantRes.data) {
    throw new AppError("TENANT_NOT_FOUND", "Clinic not found.", 404);
  }

  return {
    tenant: tenantRes.data,
    primaryBranch: branchRes.data ?? null,
    profile: profileRes.data ?? null,
    branding: brandingRes.data ?? null,
    services: servicesRes.data ?? [],
    workingHours: hoursRes.data ?? [],
    doctors: doctorsRes.data ?? [],
  };
}

export async function upsertClinicProfile(
  client: SupabaseClient,
  tenantId: string,
  data: {
    displayName: string;
    tagline: string;
    about: string;
    phone: string;
    whatsappNumber: string;
    email: string;
    addressLine1: string;
    city: string;
    state: string;
    pincode: string;
    onboardingStep: number;
  },
) {
  const { error } = await client.from("clinic_profiles").upsert(
    {
      tenant_id: tenantId,
      display_name: data.displayName,
      tagline: data.tagline,
      about: data.about,
      phone: data.phone,
      whatsapp_number: data.whatsappNumber,
      email: data.email,
      address_line1: data.addressLine1,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      onboarding_step: data.onboardingStep,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" },
  );

  if (error) {
    throw new AppError("PROFILE_SAVE_FAILED", "Unable to save clinic profile.", 500);
  }
}

export async function upsertClinicBranding(
  client: SupabaseClient,
  tenantId: string,
  data: { primaryColor: string; websitePublished: boolean },
) {
  const { error } = await client.from("clinic_branding").upsert(
    {
      tenant_id: tenantId,
      primary_color: data.primaryColor,
      website_published: data.websitePublished,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" },
  );

  if (error) {
    throw new AppError("BRANDING_SAVE_FAILED", "Unable to save clinic branding.", 500);
  }
}

export async function replaceClinicServices(
  client: SupabaseClient,
  tenantId: string,
  services: ReadonlyArray<{
    name: string;
    description: string;
    durationMinutes: number;
    amountPaise: number;
  }>,
) {
  const { error: delError } = await client
    .from("clinic_services")
    .delete()
    .eq("tenant_id", tenantId);

  if (delError) {
    throw new AppError("SERVICES_SAVE_FAILED", "Unable to update clinic services.", 500);
  }

  for (const svc of services) {
    const { data: inserted, error: insError } = await client
      .from("clinic_services")
      .insert({
        tenant_id: tenantId,
        name: svc.name,
        description: svc.description,
        duration_minutes: svc.durationMinutes,
      })
      .select("id")
      .single();

    if (insError || !inserted) {
      throw new AppError("SERVICES_SAVE_FAILED", "Unable to save service.", 500);
    }

    const { error: priceError } = await client.from("clinic_service_prices").insert({
      tenant_id: tenantId,
      service_id: inserted.id,
      amount_paise: svc.amountPaise,
      currency: "INR",
    });

    if (priceError) {
      throw new AppError("SERVICE_PRICE_SAVE_FAILED", "Unable to save service price.", 500);
    }
  }
}

export async function upsertWorkingHours(
  client: SupabaseClient,
  tenantId: string,
  branchId: string,
  hours: ReadonlyArray<{
    dayOfWeek: number;
    opensAt: string | null;
    closesAt: string | null;
    isClosed: boolean;
  }>,
) {
  const rows = hours.map((h) => ({
    tenant_id: tenantId,
    branch_id: branchId,
    day_of_week: h.dayOfWeek,
    opens_at: h.isClosed ? null : h.opensAt,
    closes_at: h.isClosed ? null : h.closesAt,
    is_closed: h.isClosed,
  }));

  const { error } = await client
    .from("clinic_working_hours")
    .upsert(rows, { onConflict: "tenant_id,branch_id,day_of_week" });

  if (error) {
    throw new AppError("WORKING_HOURS_SAVE_FAILED", "Unable to save working hours.", 500);
  }
}

export async function addDoctorsWithDefaultSchedule(
  client: SupabaseClient,
  tenantId: string,
  branchId: string,
  doctors: ReadonlyArray<{
    fullName: string;
    qualification: string;
    specialty: string;
    registrationNumber: string;
    slotDurationMinutes: number;
  }>,
) {
  for (const doc of doctors) {
    const { data: inserted, error: docError } = await client
      .from("doctors")
      .insert({
        tenant_id: tenantId,
        full_name: doc.fullName,
        qualification: doc.qualification,
        specialty: doc.specialty,
        registration_number: doc.registrationNumber,
      })
      .select("id")
      .single();

    if (docError || !inserted) {
      throw new AppError("DOCTOR_SAVE_FAILED", "Unable to save doctor profile.", 500);
    }

    await client.from("doctor_branches").upsert(
      { tenant_id: tenantId, doctor_id: inserted.id, branch_id: branchId },
      { onConflict: "tenant_id,doctor_id,branch_id" },
    );

    // Default Mon-Sat 09:00-17:00 schedule so clinic is immediately bookable
    const schedules = [1, 2, 3, 4, 5, 6].map((day) => ({
      tenant_id: tenantId,
      doctor_id: inserted.id,
      branch_id: branchId,
      day_of_week: day,
      start_time: "09:00",
      end_time: "17:00",
      slot_duration_minutes: doc.slotDurationMinutes,
    }));
    await client.from("doctor_schedules").insert(schedules);
  }
}

export async function markOnboardingCompleted(client: SupabaseClient, tenantId: string) {
  await client
    .from("clinic_profiles")
    .update({
      onboarding_step: 6,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId);

  await client.from("clinic_booking_settings").upsert(
    { tenant_id: tenantId },
    { onConflict: "tenant_id" },
  );
}
