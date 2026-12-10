import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuthUserContext } from "@yarvo/permissions";
import type { AddDiagnosisInput, AppendClinicalNoteInput } from "@yarvo/validation";
import { AppError } from "@/lib/errors";
import { recordAuditEvent } from "@/modules/audit/service";
import { assertConsultationAccess } from "./policy";
import {
  createSupabaseConsultationRepository,
  type ConsultationRepository,
} from "./repository";

export class ConsultationService {
  constructor(
    private readonly repo: ConsultationRepository,
    private readonly auditClient?: SupabaseClient,
  ) {}

  async start(params: {
    user: AuthUserContext;
    appointmentId: string;
    correlationId: string;
  }) {
    const started = await this.repo.startFromAppointment({
      tenantId: params.user.tenantId,
      appointmentId: params.appointmentId,
      actorUserId: params.user.userId,
    });

    assertConsultationAccess({
      user: params.user,
      consultationTenantId: started.tenant_id,
      assignedDoctorUserId: started.assigned_doctor_user_id,
    });

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.user.tenantId,
        actorUserId: params.user.userId,
        action: "consultation.started",
        resourceType: "consultation",
        resourceId: started.id,
        correlationId: params.correlationId,
      });
    }

    return started;
  }

  async getById(params: {
    user: AuthUserContext;
    consultationId: string;
    correlationId: string;
  }) {
    const consultation = await this.repo.getConsultationWithDoctor(
      params.user.tenantId,
      params.consultationId,
    );
    if (!consultation) {
      throw new AppError("CONSULTATION_NOT_FOUND", "Consultation not found.", 404);
    }

    assertConsultationAccess({
      user: params.user,
      consultationTenantId: consultation.tenant_id,
      assignedDoctorUserId: consultation.assigned_doctor_user_id,
    });

    const [notes, diagnoses] = await Promise.all([
      this.repo.listNotes(params.user.tenantId, params.consultationId),
      this.repo.listDiagnoses(params.user.tenantId, params.consultationId),
    ]);

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.user.tenantId,
        actorUserId: params.user.userId,
        action: "consultation.viewed",
        resourceType: "consultation",
        resourceId: params.consultationId,
        correlationId: params.correlationId,
      });
    }

    return { consultation, notes, diagnoses };
  }

  async appendNote(params: {
    user: AuthUserContext;
    consultationId: string;
    correlationId: string;
    input: AppendClinicalNoteInput;
  }) {
    const consultation = await this.repo.getConsultationWithDoctor(
      params.user.tenantId,
      params.consultationId,
    );
    if (!consultation) {
      throw new AppError("CONSULTATION_NOT_FOUND", "Consultation not found.", 404);
    }

    assertConsultationAccess({
      user: params.user,
      consultationTenantId: consultation.tenant_id,
      assignedDoctorUserId: consultation.assigned_doctor_user_id,
    });

    const note = await this.repo.appendNoteVersion({
      tenantId: params.user.tenantId,
      consultationId: params.consultationId,
      authorUserId: params.user.userId,
      input: params.input,
    });

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.user.tenantId,
        actorUserId: params.user.userId,
        action: "clinical_note.appended",
        resourceType: "clinical_note",
        resourceId: note.id,
        correlationId: params.correlationId,
        metadata: { version: note.version },
      });
    }

    return note;
  }

  async addDiagnosis(params: {
    user: AuthUserContext;
    consultationId: string;
    correlationId: string;
    input: AddDiagnosisInput;
  }) {
    const consultation = await this.repo.getConsultationWithDoctor(
      params.user.tenantId,
      params.consultationId,
    );
    if (!consultation) {
      throw new AppError("CONSULTATION_NOT_FOUND", "Consultation not found.", 404);
    }

    assertConsultationAccess({
      user: params.user,
      consultationTenantId: consultation.tenant_id,
      assignedDoctorUserId: consultation.assigned_doctor_user_id,
    });

    const diag = await this.repo.addDiagnosis({
      tenantId: params.user.tenantId,
      consultationId: params.consultationId,
      input: params.input,
    });

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.user.tenantId,
        actorUserId: params.user.userId,
        action: "diagnosis.added",
        resourceType: "diagnosis",
        resourceId: diag.id,
        correlationId: params.correlationId,
      });
    }

    return diag;
  }

  async complete(params: {
    user: AuthUserContext;
    consultationId: string;
    correlationId: string;
  }) {
    const consultation = await this.repo.getConsultationWithDoctor(
      params.user.tenantId,
      params.consultationId,
    );
    if (!consultation) {
      throw new AppError("CONSULTATION_NOT_FOUND", "Consultation not found.", 404);
    }

    assertConsultationAccess({
      user: params.user,
      consultationTenantId: consultation.tenant_id,
      assignedDoctorUserId: consultation.assigned_doctor_user_id,
    });

    await this.repo.completeConsultation({
      tenantId: params.user.tenantId,
      consultationId: params.consultationId,
      appointmentId: consultation.appointment_id,
      actorUserId: params.user.userId,
    });

    if (this.auditClient) {
      await recordAuditEvent(this.auditClient, {
        tenantId: params.user.tenantId,
        actorUserId: params.user.userId,
        action: "consultation.completed",
        resourceType: "consultation",
        resourceId: params.consultationId,
        correlationId: params.correlationId,
      });
    }

    return { id: params.consultationId, status: "completed" };
  }
}

export function createConsultationService(client: SupabaseClient) {
  return new ConsultationService(createSupabaseConsultationRepository(client), client);
}
