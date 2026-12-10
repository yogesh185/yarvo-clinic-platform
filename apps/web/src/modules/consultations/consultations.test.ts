import { describe, expect, it } from "vitest";
import type { ClinicalNoteVersion, ConsultationRecord, ConsultationRepository } from "./repository";
import { ConsultationService } from "./service";

function createInMemoryConsultationRepo(): ConsultationRepository {
  const consultation: ConsultationRecord = {
    id: "c1",
    tenant_id: "t1",
    appointment_id: "a1",
    patient_id: "p1",
    doctor_id: "d1",
    assigned_doctor_user_id: "doc-1-user",
    status: "in_progress",
    started_at: "2026-12-08T10:00:00Z",
    completed_at: null,
  };
  const notes: ClinicalNoteVersion[] = [];

  return {
    async getConsultationWithDoctor(tenantId, consultationId) {
      if (tenantId === consultation.tenant_id && consultationId === consultation.id) {
        return consultation;
      }
      return null;
    },
    async startFromAppointment() {
      return consultation;
    },
    async listNotes() {
      return [...notes].sort((a, b) => b.version - a.version);
    },
    async listDiagnoses() {
      return [];
    },
    async appendNoteVersion({ authorUserId, input }) {
      const version = notes.length + 1;
      const entry: ClinicalNoteVersion = {
        id: `n-${version}`,
        version,
        author_user_id: authorUserId,
        chief_complaint: input.chiefComplaint,
        examination: input.examination,
        assessment: input.assessment,
        plan: input.plan,
        created_at: new Date().toISOString(),
      };
      notes.push(entry);
      return entry;
    },
    async addDiagnosis() {
      return { id: "diag-1" };
    },
    async completeConsultation() {
      consultation.status = "completed";
      consultation.completed_at = new Date().toISOString();
    },
  };
}

describe("Consultations & Treatment-Relationship Access (M7)", () => {
  it("blocks another doctor in the same clinic from opening an unassigned record", async () => {
    const service = new ConsultationService(createInMemoryConsultationRepo());
    const unassignedDoctor = {
      userId: "doc-2-user",
      tenantId: "t1",
      roles: ["doctor" as const],
    };

    await expect(
      service.getById({
        user: unassignedDoctor,
        consultationId: "c1",
        correlationId: "corr-1",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN_TREATMENT_RELATIONSHIP", statusCode: 403 });
  });

  it("allows assigned doctor to read, append versioned notes, and complete consultation", async () => {
    const service = new ConsultationService(createInMemoryConsultationRepo());
    const assignedDoctor = {
      userId: "doc-1-user",
      tenantId: "t1",
      roles: ["doctor" as const],
    };

    const n1 = await service.appendNote({
      user: assignedDoctor,
      consultationId: "c1",
      correlationId: "corr-2",
      input: { chiefComplaint: "Toothache", examination: "", assessment: "", plan: "" },
    });
    const n2 = await service.appendNote({
      user: assignedDoctor,
      consultationId: "c1",
      correlationId: "corr-3",
      input: { chiefComplaint: "Toothache (updated)", examination: "Caries", assessment: "", plan: "RCT" },
    });

    expect(n1.version).toBe(1);
    expect(n2.version).toBe(2);

    const view = await service.getById({
      user: assignedDoctor,
      consultationId: "c1",
      correlationId: "corr-4",
    });
    expect(view.notes).toHaveLength(2);

    const done = await service.complete({
      user: assignedDoctor,
      consultationId: "c1",
      correlationId: "corr-5",
    });
    expect(done.status).toBe("completed");
  });
});
