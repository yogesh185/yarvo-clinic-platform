import type { SupabaseClient } from "@supabase/supabase-js";
import type { AddDiagnosisInput, AppendClinicalNoteInput } from "@yarvo/validation";
import { AppError } from "@/lib/errors";

export interface ConsultationRecord {
  id: string;
  tenant_id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  assigned_doctor_user_id: string | null;
  status: "in_progress" | "completed";
  started_at: string;
  completed_at: string | null;
}

export interface ClinicalNoteVersion {
  id: string;
  version: number;
  author_user_id: string;
  chief_complaint: string;
  examination: string;
  assessment: string;
  plan: string;
  created_at: string;
}

export interface DiagnosisRecord {
  id: string;
  icd10_code: string;
  label: string;
  is_primary: boolean;
  created_at: string;
}

export interface ConsultationRepository {
  getConsultationWithDoctor(tenantId: string, consultationId: string): Promise<ConsultationRecord | null>;
  startFromAppointment(params: {
    tenantId: string;
    appointmentId: string;
    actorUserId: string;
  }): Promise<ConsultationRecord>;
  listNotes(tenantId: string, consultationId: string): Promise<ClinicalNoteVersion[]>;
  listDiagnoses(tenantId: string, consultationId: string): Promise<DiagnosisRecord[]>;
  appendNoteVersion(params: {
    tenantId: string;
    consultationId: string;
    authorUserId: string;
    input: AppendClinicalNoteInput;
  }): Promise<ClinicalNoteVersion>;
  addDiagnosis(params: {
    tenantId: string;
    consultationId: string;
    input: AddDiagnosisInput;
  }): Promise<{ id: string }>;
  completeConsultation(params: {
    tenantId: string;
    consultationId: string;
    appointmentId: string;
    actorUserId: string;
  }): Promise<void>;
}

export function createSupabaseConsultationRepository(client: SupabaseClient): ConsultationRepository {
  return {
    async getConsultationWithDoctor(tenantId, consultationId) {
      const { data, error } = await client
        .from("consultations")
        .select("id, tenant_id, appointment_id, patient_id, doctor_id, status, started_at, completed_at, doctors(user_id)")
        .eq("tenant_id", tenantId)
        .eq("id", consultationId)
        .maybeSingle();

      if (error) {
        throw new AppError("CONSULTATION_LOOKUP_FAILED", "Unable to load consultation.", 500);
      }
      if (!data) return null;

      const docObj = Array.isArray(data.doctors) ? data.doctors[0] : data.doctors;
      return {
        id: data.id as string,
        tenant_id: data.tenant_id as string,
        appointment_id: data.appointment_id as string,
        patient_id: data.patient_id as string,
        doctor_id: data.doctor_id as string,
        assigned_doctor_user_id: (docObj?.user_id as string | null | undefined) ?? null,
        status: data.status as "in_progress" | "completed",
        started_at: data.started_at as string,
        completed_at: (data.completed_at as string | null) ?? null,
      };
    },

    async startFromAppointment({ tenantId, appointmentId, actorUserId }) {
      const { data: appt, error: apptErr } = await client
        .from("appointments")
        .select("id, patient_id, doctor_id, status, doctors(user_id)")
        .eq("tenant_id", tenantId)
        .eq("id", appointmentId)
        .single();

      if (apptErr || !appt) {
        throw new AppError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
      }
      if (appt.status !== "checked_in") {
        throw new AppError(
          "INVALID_STATUS_TRANSITION",
          "Patient must be checked in before starting a consultation.",
          409,
        );
      }

      const { error: updErr } = await client
        .from("appointments")
        .update({ status: "in_consultation", updated_at: new Date().toISOString() })
        .eq("tenant_id", tenantId)
        .eq("id", appointmentId)
        .eq("status", "checked_in");

      if (updErr) {
        throw new AppError("APPOINTMENT_UPDATE_FAILED", "Unable to start consultation.", 500);
      }

      await client.from("appointment_status_history").insert({
        tenant_id: tenantId,
        appointment_id: appointmentId,
        from_status: "checked_in",
        to_status: "in_consultation",
        changed_by: actorUserId,
        reason: "Consultation started",
      });

      const { data: created, error: cErr } = await client
        .from("consultations")
        .insert({
          tenant_id: tenantId,
          appointment_id: appointmentId,
          patient_id: appt.patient_id,
          doctor_id: appt.doctor_id,
        })
        .select("*")
        .single();

      if (cErr || !created) {
        throw new AppError("CONSULTATION_CREATE_FAILED", "Unable to create consultation.", 500);
      }

      const docObj = Array.isArray(appt.doctors) ? appt.doctors[0] : appt.doctors;
      return {
        id: created.id as string,
        tenant_id: created.tenant_id as string,
        appointment_id: created.appointment_id as string,
        patient_id: created.patient_id as string,
        doctor_id: created.doctor_id as string,
        assigned_doctor_user_id: (docObj?.user_id as string | null | undefined) ?? null,
        status: "in_progress",
        started_at: created.started_at as string,
        completed_at: null,
      };
    },

    async listNotes(tenantId, consultationId) {
      const { data } = await client
        .from("clinical_notes")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("consultation_id", consultationId)
        .order("version", { ascending: false });
      return (data ?? []) as ClinicalNoteVersion[];
    },

    async appendNoteVersion({ tenantId, consultationId, authorUserId, input }) {
      const { data: latest } = await client
        .from("clinical_notes")
        .select("version")
        .eq("tenant_id", tenantId)
        .eq("consultation_id", consultationId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextVersion = ((latest?.version as number | undefined) ?? 0) + 1;

      const { data, error } = await client
        .from("clinical_notes")
        .insert({
          tenant_id: tenantId,
          consultation_id: consultationId,
          version: nextVersion,
          author_user_id: authorUserId,
          chief_complaint: input.chiefComplaint,
          examination: input.examination,
          assessment: input.assessment,
          plan: input.plan,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new AppError("NOTE_APPEND_FAILED", "Unable to save clinical note version.", 500);
      }

      return data as ClinicalNoteVersion;
    },

    async listDiagnoses(tenantId, consultationId) {
      const { data } = await client
        .from("diagnoses")
        .select("id, icd10_code, label, is_primary, created_at")
        .eq("tenant_id", tenantId)
        .eq("consultation_id", consultationId)
        .order("created_at", { ascending: false });
      return (data ?? []) as DiagnosisRecord[];
    },

    async addDiagnosis({ tenantId, consultationId, input }) {
      const { data, error } = await client
        .from("diagnoses")
        .insert({
          tenant_id: tenantId,
          consultation_id: consultationId,
          icd10_code: input.icd10Code,
          label: input.label,
          is_primary: input.isPrimary,
        })
        .select("id")
        .single();

      if (error || !data) {
        throw new AppError("DIAGNOSIS_CREATE_FAILED", "Unable to add diagnosis.", 500);
      }
      return { id: data.id as string };
    },

    async completeConsultation({ tenantId, consultationId, appointmentId, actorUserId }) {
      const nowIso = new Date().toISOString();
      await client
        .from("consultations")
        .update({ status: "completed", completed_at: nowIso, updated_at: nowIso })
        .eq("tenant_id", tenantId)
        .eq("id", consultationId);

      await client
        .from("appointments")
        .update({ status: "completed", updated_at: nowIso })
        .eq("tenant_id", tenantId)
        .eq("id", appointmentId)
        .eq("status", "in_consultation");

      await client.from("appointment_status_history").insert({
        tenant_id: tenantId,
        appointment_id: appointmentId,
        from_status: "in_consultation",
        to_status: "completed",
        changed_by: actorUserId,
        reason: "Consultation completed",
      });
    },
  };
}
