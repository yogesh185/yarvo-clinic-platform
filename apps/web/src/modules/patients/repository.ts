import type { SupabaseClient } from "@supabase/supabase-js";
import type { CreatePatientInput, UpdatePatientInput } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import {
  computeContactHmac,
  decryptContactField,
  encryptContactField,
  normalizeIndianPhone,
} from "./crypto";
import type { RawPatientRecord } from "./masking";

function getHmacSecret(): string {
  return process.env.PATIENT_HMAC_SECRET || "dev-only-hmac-secret-change-in-prod-32bytes";
}

export async function createPatientRecord(
  client: SupabaseClient,
  tenantId: string,
  input: CreatePatientInput,
): Promise<RawPatientRecord> {
  const secret = getHmacSecret();
  const { data: numData, error: numErr } = await client.rpc("next_patient_number", {
    p_tenant_id: tenantId,
  });

  if (numErr || !numData) {
    throw new AppError("PATIENT_NUMBER_FAILED", "Unable to generate patient number.", 500);
  }

  const { data: patient, error: pErr } = await client
    .from("patients")
    .insert({
      tenant_id: tenantId,
      patient_number: numData as string,
      full_name: input.fullName,
      date_of_birth: input.dateOfBirth ?? null,
    })
    .select("*")
    .single();

  if (pErr || !patient) {
    throw new AppError("PATIENT_CREATE_FAILED", "Unable to register patient.", 500);
  }

  const normalizedPhone = normalizeIndianPhone(input.phone);
  const phoneEncrypted = encryptContactField(normalizedPhone, secret);
  const phoneHmac = computeContactHmac(normalizedPhone, secret);
  const emailTrimmed = input.email?.trim() ?? "";

  await client.from("patient_contacts").insert({
    tenant_id: tenantId,
    patient_id: patient.id,
    phone_encrypted: phoneEncrypted,
    phone_hmac: phoneHmac,
    email_encrypted: emailTrimmed ? encryptContactField(emailTrimmed, secret) : null,
    email_hmac: emailTrimmed ? computeContactHmac(emailTrimmed, secret) : null,
    address_line1: input.addressLine1,
    city: input.city,
    pincode: input.pincode,
  });

  await client.from("patient_consents").insert([
    {
      tenant_id: tenantId,
      patient_id: patient.id,
      purpose: "treatment_and_booking",
      granted: input.consentTreatment,
    },
    {
      tenant_id: tenantId,
      patient_id: patient.id,
      purpose: "appointment_reminders",
      granted: input.consentReminders,
    },
  ]);

  return patient as RawPatientRecord;
}

export async function searchPatientsCursor(
  client: SupabaseClient,
  tenantId: string,
  params: { q?: string | undefined; cursor?: string | undefined; limit: number },
): Promise<{ items: RawPatientRecord[]; nextCursor: string | null }> {
  const secret = getHmacSecret();
  const q = params.q?.trim();

  // Exact-match phone search via keyed HMAC hash
  if (q && /^\d{10}$/.test(normalizeIndianPhone(q))) {
    const hmac = computeContactHmac(normalizeIndianPhone(q), secret);
    const { data: contacts } = await client
      .from("patient_contacts")
      .select("patient_id")
      .eq("tenant_id", tenantId)
      .eq("phone_hmac", hmac);

    const ids = (contacts ?? []).map((c) => c.patient_id as string);
    if (ids.length === 0) return { items: [], nextCursor: null };

    const { data } = await client
      .from("patients")
      .select("id, tenant_id, patient_number, full_name, date_of_birth, status, created_at")
      .eq("tenant_id", tenantId)
      .in("id", ids);

    return { items: (data ?? []) as RawPatientRecord[], nextCursor: null };
  }

  let query = client
    .from("patients")
    .select("id, tenant_id, patient_number, full_name, date_of_birth, status, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(params.limit + 1);

  if (q) {
    query = query.ilike("full_name", `%${q}%`);
  }
  if (params.cursor) {
    query = query.lt("created_at", params.cursor);
  }

  const { data, error } = await query;
  if (error) {
    throw new AppError("PATIENT_SEARCH_FAILED", "Unable to search patients.", 500);
  }

  const rows = (data ?? []) as RawPatientRecord[];
  const hasMore = rows.length > params.limit;
  const items = hasMore ? rows.slice(0, params.limit) : rows;
  const nextCursor = hasMore ? (items[items.length - 1]?.created_at ?? null) : null;

  return { items, nextCursor };
}

export async function getPatientDetailRecord(
  client: SupabaseClient,
  tenantId: string,
  patientId: string,
): Promise<RawPatientRecord | null> {
  const { data: patient, error } = await client
    .from("patients")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("id", patientId)
    .maybeSingle();

  if (error) {
    throw new AppError("PATIENT_LOOKUP_FAILED", "Unable to load patient.", 500);
  }
  if (!patient) return null;

  const { data: contact } = await client
    .from("patient_contacts")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("patient_id", patientId)
    .maybeSingle();

  const secret = getHmacSecret();
  const phone = contact?.phone_encrypted
    ? decryptContactField(contact.phone_encrypted as string, secret)
    : null;
  const email = contact?.email_encrypted
    ? decryptContactField(contact.email_encrypted as string, secret)
    : null;

  return {
    ...(patient as RawPatientRecord),
    phone,
    email,
    address_line1: (contact?.address_line1 as string | undefined) ?? "",
    city: (contact?.city as string | undefined) ?? "",
    pincode: (contact?.pincode as string | undefined) ?? "",
  };
}

export async function updatePatientRecord(
  client: SupabaseClient,
  tenantId: string,
  patientId: string,
  input: UpdatePatientInput,
): Promise<void> {
  if (input.fullName !== undefined || input.dateOfBirth !== undefined) {
    const { error } = await client
      .from("patients")
      .update({
        ...(input.fullName !== undefined ? { full_name: input.fullName } : {}),
        ...(input.dateOfBirth !== undefined ? { date_of_birth: input.dateOfBirth } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("tenant_id", tenantId)
      .eq("id", patientId);

    if (error) {
      throw new AppError("PATIENT_UPDATE_FAILED", "Unable to update patient.", 500);
    }
  }

  if (
    input.phone !== undefined ||
    input.email !== undefined ||
    input.addressLine1 !== undefined ||
    input.city !== undefined ||
    input.pincode !== undefined
  ) {
    const secret = getHmacSecret();
    const contactUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.phone !== undefined) {
      const normalized = normalizeIndianPhone(input.phone);
      contactUpdates.phone_encrypted = encryptContactField(normalized, secret);
      contactUpdates.phone_hmac = computeContactHmac(normalized, secret);
    }
    if (input.email !== undefined) {
      contactUpdates.email_encrypted = encryptContactField(input.email, secret);
      contactUpdates.email_hmac = computeContactHmac(input.email, secret);
    }
    if (input.addressLine1 !== undefined) contactUpdates.address_line1 = input.addressLine1;
    if (input.city !== undefined) contactUpdates.city = input.city;
    if (input.pincode !== undefined) contactUpdates.pincode = input.pincode;

    await client
      .from("patient_contacts")
      .update(contactUpdates)
      .eq("tenant_id", tenantId)
      .eq("patient_id", patientId);
  }
}
