import { can, type AuthUserContext } from "@yarvo/permissions";

export interface RawPatientRecord {
  id: string;
  tenant_id: string;
  patient_number: string;
  full_name: string;
  date_of_birth: string | null;
  status: string;
  created_at: string;
  phone?: string | null;
  email?: string | null;
  address_line1?: string;
  city?: string;
  pincode?: string;
  clinical_summary?: string | null;
}

export interface MaskedPatientListDto {
  id: string;
  patientNumber: string;
  fullName: string;
  status: string;
  createdAt: string;
}

export interface MaskedPatientProfileDto extends MaskedPatientListDto {
  dateOfBirth: string | null;
  phone: string | null;
  email: string | null;
  addressLine1: string;
  city: string;
  pincode: string;
  canViewClinicalRecords: boolean;
  clinicalSummary?: string | null;
}

/**
 * Search results NEVER expose medical details or contact PII beyond identification.
 */
export function toPatientSearchDto(raw: RawPatientRecord): MaskedPatientListDto {
  return {
    id: raw.id,
    patientNumber: raw.patient_number,
    fullName: raw.full_name,
    status: raw.status,
    createdAt: raw.created_at,
  };
}

/**
 * Role-based field masking:
 * - Receptionist / Billing see demographics only (canViewClinicalRecords = false, clinicalSummary omitted).
 * - Doctor / Owner / Admin with `consultation.read` receive `canViewClinicalRecords = true`.
 */
export function toMaskedPatientProfileDto(
  raw: RawPatientRecord,
  user: AuthUserContext,
): MaskedPatientProfileDto {
  const canReadClinical = can(user, "consultation.read", { tenantId: raw.tenant_id });

  const base: MaskedPatientProfileDto = {
    id: raw.id,
    patientNumber: raw.patient_number,
    fullName: raw.full_name,
    status: raw.status,
    createdAt: raw.created_at,
    dateOfBirth: raw.date_of_birth,
    phone: raw.phone ?? null,
    email: raw.email ?? null,
    addressLine1: raw.address_line1 ?? "",
    city: raw.city ?? "",
    pincode: raw.pincode ?? "",
    canViewClinicalRecords: canReadClinical,
  };

  if (canReadClinical && raw.clinical_summary !== undefined) {
    base.clinicalSummary = raw.clinical_summary;
  }

  return base;
}
