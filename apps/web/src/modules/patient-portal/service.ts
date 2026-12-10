import { AppError } from "@/lib/errors";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { computeContactHmac } from "@/modules/patients/crypto";
import { recordAuditEvent } from "@/modules/audit/service";

function getHmacSecret(): string {
  return process.env.PATIENT_HMAC_SECRET || "dev-only-hmac-secret-change-in-prod-32bytes";
}

interface MatchedPatientIdentity {
  tenantId: string;
  patientId: string;
  fullName: string;
  patientNumber: string;
  clinicName: string;
  clinicSlug: string;
}

async function requireAuthenticatedPatientIdentities() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new AppError("UNAUTHORIZED", "Please sign in to access the patient portal.", 401);
  }

  const email = user.email?.trim().toLowerCase();
  if (!email) {
    return { user, identities: [] as MatchedPatientIdentity[] };
  }

  const admin = createSupabaseAdminClient();
  const emailHmac = computeContactHmac(email, getHmacSecret());

  const { data: contacts } = await admin
    .from("patient_contacts")
    .select("tenant_id, patient_id, patients(id, full_name, patient_number), tenants(name, slug)")
    .eq("email_hmac", emailHmac);

  const identities: MatchedPatientIdentity[] = (contacts ?? []).map((row) => {
    const patientObj = Array.isArray(row.patients) ? row.patients[0] : row.patients;
    const tenantObj = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants;
    return {
      tenantId: row.tenant_id as string,
      patientId: row.patient_id as string,
      fullName: (patientObj?.full_name as string | undefined) ?? "Patient",
      patientNumber: (patientObj?.patient_number as string | undefined) ?? "",
      clinicName: (tenantObj?.name as string | undefined) ?? "Clinic",
      clinicSlug: (tenantObj?.slug as string | undefined) ?? "",
    };
  });

  return { user, identities };
}

export async function getPatientAppointmentsForUser() {
  const { user, identities } = await requireAuthenticatedPatientIdentities();
  if (identities.length === 0) {
    return { userEmail: user.email ?? "", appointments: [] };
  }

  const admin = createSupabaseAdminClient();
  const patientIds = identities.map((i) => i.patientId);

  const { data: rows, error } = await admin
    .from("appointments")
    .select(
      "id, tenant_id, patient_id, starts_at, ends_at, status, booking_reference, tenants(name, slug), doctors(full_name), clinic_services(name), queue_entries(token_number, public_token, status)",
    )
    .in("patient_id", patientIds)
    .order("starts_at", { ascending: false })
    .limit(50);

  if (error) {
    throw new AppError("PATIENT_APPOINTMENTS_FAILED", "Unable to load your appointments.", 500);
  }

  const appointments = (rows ?? []).map((r) => {
    const tenantObj = Array.isArray(r.tenants) ? r.tenants[0] : r.tenants;
    const docObj = Array.isArray(r.doctors) ? r.doctors[0] : r.doctors;
    const svcObj = Array.isArray(r.clinic_services) ? r.clinic_services[0] : r.clinic_services;
    const queueArr = Array.isArray(r.queue_entries)
      ? r.queue_entries
      : r.queue_entries
        ? [r.queue_entries]
        : [];
    const activeQueue = queueArr[0] as
      | { token_number?: number; public_token?: string; status?: string }
      | undefined;

    return {
      id: r.id as string,
      startsAt: r.starts_at as string,
      endsAt: r.ends_at as string,
      status: r.status as string,
      bookingReference: r.booking_reference as string,
      clinicName: (tenantObj?.name as string | undefined) ?? "Clinic",
      clinicSlug: (tenantObj?.slug as string | undefined) ?? "",
      doctorName: (docObj?.full_name as string | undefined) ?? "Assigned Doctor",
      serviceName: (svcObj?.name as string | undefined) ?? "Consultation",
      tokenNumber: activeQueue?.token_number ?? null,
      publicToken: activeQueue?.public_token ?? null,
    };
  });

  return { userEmail: user.email ?? "", appointments };
}

export async function getPatientDashboardSummary() {
  const { appointments, userEmail } = await getPatientAppointmentsForUser();
  const upcoming = appointments.filter((a) =>
    ["requested", "confirmed", "checked_in", "in_consultation"].includes(a.status),
  );
  const completedCount = appointments.filter((a) => a.status === "completed").length;

  return {
    userEmail,
    upcomingCount: upcoming.length,
    completedCount,
    nextAppointment: upcoming[upcoming.length - 1] ?? null,
  };
}

export async function cancelAppointmentForPatient(appointmentId: string, correlationId: string) {
  const { user, identities } = await requireAuthenticatedPatientIdentities();
  if (identities.length === 0) {
    throw new AppError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
  }

  const admin = createSupabaseAdminClient();
  const patientIds = identities.map((i) => i.patientId);

  const { data: appt, error } = await admin
    .from("appointments")
    .select("id, tenant_id, patient_id, status")
    .eq("id", appointmentId)
    .in("patient_id", patientIds)
    .maybeSingle();

  if (error || !appt) {
    throw new AppError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
  }

  if (!["requested", "confirmed"].includes(appt.status as string)) {
    throw new AppError(
      "CANNOT_CANCEL_APPOINTMENT",
      "Only requested or confirmed appointments can be cancelled online.",
      409,
    );
  }

  const { error: updErr } = await admin
    .from("appointments")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", appointmentId)
    .eq("tenant_id", appt.tenant_id);

  if (updErr) {
    throw new AppError("CANCEL_FAILED", "Unable to cancel appointment.", 500);
  }

  await admin.from("appointment_status_history").insert({
    tenant_id: appt.tenant_id,
    appointment_id: appointmentId,
    from_status: appt.status,
    to_status: "cancelled",
    changed_by: user.id,
    reason: "Cancelled by patient via portal",
  });

  await recordAuditEvent(admin, {
    tenantId: appt.tenant_id as string,
    actorUserId: user.id,
    action: "appointment.cancelled",
    resourceType: "appointment",
    resourceId: appointmentId,
    correlationId,
    metadata: { source: "patient_portal" },
  });

  return { id: appointmentId, status: "cancelled" };
}

export async function getPatientRecordsForUser() {
  const { identities } = await requireAuthenticatedPatientIdentities();
  if (identities.length === 0) {
    return { records: [] };
  }

  const admin = createSupabaseAdminClient();
  const patientIds = identities.map((i) => i.patientId);

  const { data: consultations, error } = await admin
    .from("consultations")
    .select(
      "id, tenant_id, status, started_at, completed_at, tenants(name), doctors(full_name), diagnoses(id, icd10_code, label, is_primary)",
    )
    .in("patient_id", patientIds)
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .limit(30);

  if (error) {
    throw new AppError("PATIENT_RECORDS_FAILED", "Unable to load consultation records.", 500);
  }

  const records = (consultations ?? []).map((c) => {
    const tenantObj = Array.isArray(c.tenants) ? c.tenants[0] : c.tenants;
    const docObj = Array.isArray(c.doctors) ? c.doctors[0] : c.doctors;
    const diagnoses = Array.isArray(c.diagnoses) ? c.diagnoses : [];
    return {
      id: c.id as string,
      clinicName: (tenantObj?.name as string | undefined) ?? "Clinic",
      doctorName: (docObj?.full_name as string | undefined) ?? "Doctor",
      completedAt: (c.completed_at as string | null) ?? (c.started_at as string),
      diagnoses: diagnoses.map((d) => ({
        id: d.id as string,
        icd10Code: (d.icd10_code as string | undefined) ?? "",
        label: d.label as string,
        isPrimary: Boolean(d.is_primary),
      })),
    };
  });

  return { records };
}

export async function getPatientConsentsForUser() {
  const { identities } = await requireAuthenticatedPatientIdentities();
  if (identities.length === 0) {
    return { clinics: [] };
  }

  const admin = createSupabaseAdminClient();
  const patientIds = identities.map((i) => i.patientId);

  const { data: rows } = await admin
    .from("patient_consents")
    .select("tenant_id, patient_id, purpose, granted, granted_at, revoked_at")
    .in("patient_id", patientIds);

  const clinics = identities.map((id) => {
    const clinicConsents = (rows ?? []).filter(
      (r) => r.tenant_id === id.tenantId && r.patient_id === id.patientId,
    );
    const purposes = ["treatment_and_booking", "appointment_reminders", "whatsapp_updates"] as const;
    return {
      tenantId: id.tenantId,
      patientId: id.patientId,
      clinicName: id.clinicName,
      patientNumber: id.patientNumber,
      consents: purposes.map((purpose) => {
        const match = clinicConsents.find((c) => c.purpose === purpose);
        return {
          purpose,
          granted: match ? Boolean(match.granted) : purpose === "treatment_and_booking",
          updatedAt: (match?.revoked_at ?? match?.granted_at ?? null) as string | null,
        };
      }),
    };
  });

  return { clinics };
}

export async function updatePatientConsentForUser(params: {
  tenantId: string;
  patientId: string;
  purpose: "treatment_and_booking" | "appointment_reminders" | "whatsapp_updates";
  granted: boolean;
  correlationId: string;
}) {
  const { user, identities } = await requireAuthenticatedPatientIdentities();
  const owns = identities.some(
    (i) => i.tenantId === params.tenantId && i.patientId === params.patientId,
  );
  if (!owns) {
    throw new AppError("FORBIDDEN", "You can only update your own consent preferences.", 403);
  }

  const admin = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();

  const { error } = await admin.from("patient_consents").upsert(
    {
      tenant_id: params.tenantId,
      patient_id: params.patientId,
      purpose: params.purpose,
      granted: params.granted,
      granted_at: params.granted ? nowIso : undefined,
      revoked_at: params.granted ? null : nowIso,
    },
    { onConflict: "tenant_id,patient_id,purpose" },
  );

  if (error) {
    throw new AppError("CONSENT_UPDATE_FAILED", "Unable to update consent preference.", 500);
  }

  await recordAuditEvent(admin, {
    tenantId: params.tenantId,
    actorUserId: user.id,
    action: "patient.consent_updated",
    resourceType: "patient_consent",
    resourceId: params.patientId,
    correlationId: params.correlationId,
    metadata: { purpose: params.purpose, granted: params.granted },
  });

  return { saved: true };
}
