import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuthUserContext } from "@yarvo/permissions";
import type { CreatePatientInput, UpdatePatientInput } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { recordAuditEvent } from "@/modules/audit/service";
import { toMaskedPatientProfileDto, toPatientSearchDto } from "./masking";
import {
  createPatientRecord,
  getPatientDetailRecord,
  searchPatientsCursor,
  updatePatientRecord,
} from "./repository";

export async function registerPatient(params: {
  client: SupabaseClient;
  user: AuthUserContext;
  correlationId: string;
  input: CreatePatientInput;
}) {
  const created = await createPatientRecord(params.client, params.user.tenantId, params.input);
  await recordAuditEvent(params.client, {
    tenantId: params.user.tenantId,
    actorUserId: params.user.userId,
    action: "patient.created",
    resourceType: "patient",
    resourceId: created.id,
    correlationId: params.correlationId,
  });
  return toPatientSearchDto(created);
}

export async function listPatients(params: {
  client: SupabaseClient;
  user: AuthUserContext;
  q?: string | undefined;
  cursor?: string | undefined;
  limit: number;
}) {
  const result = await searchPatientsCursor(params.client, params.user.tenantId, {
    q: params.q,
    cursor: params.cursor,
    limit: params.limit,
  });
  return {
    items: result.items.map(toPatientSearchDto),
    nextCursor: result.nextCursor,
  };
}

export async function viewPatientProfile(params: {
  client: SupabaseClient;
  user: AuthUserContext;
  patientId: string;
  correlationId: string;
}) {
  const raw = await getPatientDetailRecord(params.client, params.user.tenantId, params.patientId);
  if (!raw) {
    throw new AppError("PATIENT_NOT_FOUND", "Patient not found.", 404);
  }

  await recordAuditEvent(params.client, {
    tenantId: params.user.tenantId,
    actorUserId: params.user.userId,
    action: "patient.record.viewed",
    resourceType: "patient",
    resourceId: params.patientId,
    correlationId: params.correlationId,
  });

  return toMaskedPatientProfileDto(raw, params.user);
}

export async function editPatientProfile(params: {
  client: SupabaseClient;
  user: AuthUserContext;
  patientId: string;
  correlationId: string;
  input: UpdatePatientInput;
}) {
  await updatePatientRecord(params.client, params.user.tenantId, params.patientId, params.input);
  await recordAuditEvent(params.client, {
    tenantId: params.user.tenantId,
    actorUserId: params.user.userId,
    action: "patient.record.updated",
    resourceType: "patient",
    resourceId: params.patientId,
    correlationId: params.correlationId,
  });
}
