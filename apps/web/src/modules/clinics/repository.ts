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

export async function getTenantSlug(client: SupabaseClient, tenantId: string): Promise<string | null> {
  const { data } = await client.from("tenants").select("slug").eq("id", tenantId).maybeSingle();
  return (data?.slug as string | undefined) ?? null;
}

export async function getClinicSettingsState(client: SupabaseClient, tenantId: string) {
  const [base, bookingRes, domainsRes] = await Promise.all([
    getOnboardingState(client, tenantId),
    client
      .from("clinic_booking_settings")
      .select("auto_confirm, min_advance_minutes, max_advance_days, buffer_minutes")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    client
      .from("clinic_domains")
      .select("id, domain, is_primary, verification_status")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: true }),
  ]);

  return {
    ...base,
    bookingSettings: bookingRes.data ?? {
      auto_confirm: true,
      min_advance_minutes: 30,
      max_advance_days: 30,
      buffer_minutes: 5,
    },
    domains: domainsRes.data ?? [],
  };
}

export async function upsertBookingSettings(
  client: SupabaseClient,
  tenantId: string,
  data: {
    autoConfirm: boolean;
    minAdvanceMinutes: number;
    maxAdvanceDays: number;
    bufferMinutes: number;
  },
) {
  const { error } = await client.from("clinic_booking_settings").upsert(
    {
      tenant_id: tenantId,
      auto_confirm: data.autoConfirm,
      min_advance_minutes: data.minAdvanceMinutes,
      max_advance_days: data.maxAdvanceDays,
      buffer_minutes: data.bufferMinutes,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" },
  );
  if (error) {
    throw new AppError("BOOKING_SETTINGS_SAVE_FAILED", "Unable to save booking settings.", 500);
  }
}

export async function listDoctorsWithSchedules(client: SupabaseClient, tenantId: string) {
  const { data, error } = await client
    .from("doctors")
    .select(
      "id, full_name, qualification, specialty, registration_number, bio, is_active, created_at, doctor_schedules(id, branch_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)",
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new AppError("DOCTORS_LOAD_FAILED", "Unable to load doctors.", 500);
  }
  return data ?? [];
}

export async function createSingleDoctor(
  client: SupabaseClient,
  tenantId: string,
  branchId: string,
  doc: {
    fullName: string;
    qualification: string;
    specialty: string;
    registrationNumber: string;
    bio?: string;
    slotDurationMinutes: number;
  },
) {
  const { data: inserted, error: docError } = await client
    .from("doctors")
    .insert({
      tenant_id: tenantId,
      full_name: doc.fullName,
      qualification: doc.qualification,
      specialty: doc.specialty,
      registration_number: doc.registrationNumber,
      bio: doc.bio ?? "",
    })
    .select("id, full_name, qualification, specialty, registration_number, bio, is_active")
    .single();

  if (docError || !inserted) {
    throw new AppError("DOCTOR_SAVE_FAILED", "Unable to create doctor.", 500);
  }

  await client.from("doctor_branches").upsert(
    { tenant_id: tenantId, doctor_id: inserted.id, branch_id: branchId },
    { onConflict: "tenant_id,doctor_id,branch_id" },
  );

  const schedules = [1, 2, 3, 4, 5, 6].map((day) => ({
    tenant_id: tenantId,
    doctor_id: inserted.id,
    branch_id: branchId,
    day_of_week: day,
    start_time: "09:00",
    end_time: "17:00",
    slot_duration_minutes: doc.slotDurationMinutes,
    is_active: true,
  }));
  await client.from("doctor_schedules").insert(schedules);

  return inserted;
}

export async function updateDoctorRecord(
  client: SupabaseClient,
  tenantId: string,
  doctorId: string,
  patch: {
    fullName?: string | undefined;
    qualification?: string | undefined;
    specialty?: string | undefined;
    registrationNumber?: string | undefined;
    bio?: string | undefined;
    isActive?: boolean | undefined;
  },
) {
  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.fullName !== undefined) updatePayload.full_name = patch.fullName;
  if (patch.qualification !== undefined) updatePayload.qualification = patch.qualification;
  if (patch.specialty !== undefined) updatePayload.specialty = patch.specialty;
  if (patch.registrationNumber !== undefined) updatePayload.registration_number = patch.registrationNumber;
  if (patch.bio !== undefined) updatePayload.bio = patch.bio;
  if (patch.isActive !== undefined) updatePayload.is_active = patch.isActive;

  const { data, error } = await client
    .from("doctors")
    .update(updatePayload)
    .eq("tenant_id", tenantId)
    .eq("id", doctorId)
    .select("id, full_name, qualification, specialty, registration_number, bio, is_active")
    .maybeSingle();

  if (error || !data) {
    throw new AppError("DOCTOR_UPDATE_FAILED", "Doctor not found or unable to update.", 404);
  }
  return data;
}

export async function replaceDoctorSchedules(
  client: SupabaseClient,
  tenantId: string,
  doctorId: string,
  branchId: string,
  schedules: ReadonlyArray<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    slotDurationMinutes: number;
    isActive: boolean;
  }>,
) {
  const { error: delError } = await client
    .from("doctor_schedules")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("doctor_id", doctorId)
    .eq("branch_id", branchId);

  if (delError) {
    throw new AppError("SCHEDULE_UPDATE_FAILED", "Unable to update doctor schedule.", 500);
  }

  const rows = schedules
    .filter((s) => s.isActive)
    .map((s) => ({
      tenant_id: tenantId,
      doctor_id: doctorId,
      branch_id: branchId,
      day_of_week: s.dayOfWeek,
      start_time: s.startTime,
      end_time: s.endTime,
      slot_duration_minutes: s.slotDurationMinutes,
      is_active: true,
    }));

  if (rows.length > 0) {
    const { error: insError } = await client.from("doctor_schedules").insert(rows);
    if (insError) {
      throw new AppError("SCHEDULE_UPDATE_FAILED", "Unable to save doctor schedule.", 500);
    }
  }
}

export async function listServicesWithPrices(client: SupabaseClient, tenantId: string) {
  const { data, error } = await client
    .from("clinic_services")
    .select("id, name, description, duration_minutes, is_active, created_at, clinic_service_prices(amount_paise, currency)")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new AppError("SERVICES_LOAD_FAILED", "Unable to load clinic services.", 500);
  }
  return data ?? [];
}

export async function createSingleService(
  client: SupabaseClient,
  tenantId: string,
  svc: {
    name: string;
    description: string;
    durationMinutes: number;
    amountPaise: number;
  },
) {
  const { data: inserted, error: insError } = await client
    .from("clinic_services")
    .insert({
      tenant_id: tenantId,
      name: svc.name,
      description: svc.description,
      duration_minutes: svc.durationMinutes,
      is_active: true,
    })
    .select("id, name, description, duration_minutes, is_active")
    .single();

  if (insError || !inserted) {
    throw new AppError("SERVICE_CREATE_FAILED", "Unable to create service.", 500);
  }

  const { error: priceErr } = await client.from("clinic_service_prices").insert({
    tenant_id: tenantId,
    service_id: inserted.id,
    amount_paise: svc.amountPaise,
    currency: "INR",
  });

  if (priceErr) {
    throw new AppError("SERVICE_PRICE_SAVE_FAILED", "Unable to save service price.", 500);
  }

  return { ...inserted, amount_paise: svc.amountPaise };
}

export async function updateServiceRecord(
  client: SupabaseClient,
  tenantId: string,
  serviceId: string,
  patch: {
    name?: string | undefined;
    description?: string | undefined;
    durationMinutes?: number | undefined;
    amountPaise?: number | undefined;
    isActive?: boolean | undefined;
  },
) {
  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.name !== undefined) updatePayload.name = patch.name;
  if (patch.description !== undefined) updatePayload.description = patch.description;
  if (patch.durationMinutes !== undefined) updatePayload.duration_minutes = patch.durationMinutes;
  if (patch.isActive !== undefined) updatePayload.is_active = patch.isActive;

  const { data, error } = await client
    .from("clinic_services")
    .update(updatePayload)
    .eq("tenant_id", tenantId)
    .eq("id", serviceId)
    .select("id, name, description, duration_minutes, is_active")
    .maybeSingle();

  if (error || !data) {
    throw new AppError("SERVICE_UPDATE_FAILED", "Service not found or unable to update.", 404);
  }

  if (patch.amountPaise !== undefined) {
    const { data: existingPrice } = await client
      .from("clinic_service_prices")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("service_id", serviceId)
      .maybeSingle();

    if (existingPrice) {
      await client
        .from("clinic_service_prices")
        .update({ amount_paise: patch.amountPaise })
        .eq("tenant_id", tenantId)
        .eq("id", existingPrice.id);
    } else {
      await client.from("clinic_service_prices").insert({
        tenant_id: tenantId,
        service_id: serviceId,
        amount_paise: patch.amountPaise,
        currency: "INR",
      });
    }
  }

  return data;
}
