"use client";

import * as React from "react";
import { Button, EmptyState, Input, StatusBadge, Toast } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface CheckedInAppointment {
  id: string;
  booking_reference: string;
  starts_at: string;
  patients: { full_name: string; patient_number: string } | null;
}

interface NoteVersion {
  id: string;
  version: number;
  chief_complaint: string;
  assessment: string;
  plan: string;
  created_at: string;
}

interface DiagnosisItem {
  id: string;
  icd10_code: string;
  label: string;
  is_primary: boolean;
}

export default function ConsultationsWorkspacePage() {
  const [checkedIn, setCheckedIn] = React.useState<CheckedInAppointment[]>([]);
  const [consultationId, setConsultationId] = React.useState<string | null>(null);
  const [notes, setNotes] = React.useState<NoteVersion[]>([]);
  const [diagnoses, setDiagnoses] = React.useState<DiagnosisItem[]>([]);

  const [chiefComplaint, setChiefComplaint] = React.useState("");
  const [examination, setExamination] = React.useState("");
  const [assessment, setAssessment] = React.useState("");
  const [plan, setPlan] = React.useState("");

  const [icd10Code, setIcd10Code] = React.useState("");
  const [diagLabel, setDiagLabel] = React.useState("");
  const [diagPrimary, setDiagPrimary] = React.useState(true);

  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadCheckedIn = React.useCallback(async () => {
    const res = await apiFetch<{ appointments: CheckedInAppointment[] }>(
      "/api/v1/appointments?status=checked_in",
    );
    if (res.data) setCheckedIn(res.data.appointments);
  }, []);

  React.useEffect(() => {
    void loadCheckedIn();
  }, [loadCheckedIn]);

  async function loadConsultationDetails(id: string) {
    const res = await apiFetch<{ notes: NoteVersion[]; diagnoses: DiagnosisItem[] }>(
      `/api/v1/consultations/${id}`,
    );
    if (res.data) {
      setNotes(res.data.notes ?? []);
      setDiagnoses(res.data.diagnoses ?? []);
    }
  }

  async function handleStart(appointmentId: string) {
    setToast(null);
    const res = await apiFetch<{ id: string }>("/api/v1/consultations/start", {
      method: "POST",
      body: JSON.stringify({ appointmentId }),
    });
    if (res.error || !res.data) {
      setToast({ type: "error", text: res.error?.message ?? "Unable to start consultation." });
      return;
    }
    setConsultationId(res.data.id);
    setNotes([]);
    setDiagnoses([]);
    await loadConsultationDetails(res.data.id);
    setToast({ type: "success", text: "Consultation started." });
    await loadCheckedIn();
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!consultationId) return;
    const res = await apiFetch<NoteVersion>(`/api/v1/consultations/${consultationId}/notes`, {
      method: "POST",
      body: JSON.stringify({ chiefComplaint, examination, assessment, plan }),
    });
    if (res.error || !res.data) {
      setToast({ type: "error", text: res.error?.message ?? "Unable to save note." });
      return;
    }
    setNotes((prev) => [res.data as NoteVersion, ...prev]);
    setToast({ type: "success", text: `Saved note version v${res.data.version}.` });
  }

  async function handleAddDiagnosis(e: React.FormEvent) {
    e.preventDefault();
    if (!consultationId) return;
    const res = await apiFetch<DiagnosisItem>(
      `/api/v1/consultations/${consultationId}/diagnoses`,
      {
        method: "POST",
        body: JSON.stringify({
          icd10Code,
          label: diagLabel,
          isPrimary: diagPrimary,
        }),
      },
    );
    if (res.error || !res.data) {
      setToast({ type: "error", text: res.error?.message ?? "Unable to add diagnosis." });
      return;
    }
    setDiagnoses((prev) => [res.data as DiagnosisItem, ...prev]);
    setIcd10Code("");
    setDiagLabel("");
    setToast({ type: "success", text: "Diagnosis recorded." });
  }

  async function handleComplete() {
    if (!consultationId) return;
    const res = await apiFetch(`/api/v1/consultations/${consultationId}/complete`, {
      method: "POST",
    });
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setToast({ type: "success", text: "Consultation completed." });
    setConsultationId(null);
    setNotes([]);
    setDiagnoses([]);
    setChiefComplaint("");
    setExamination("");
    setAssessment("");
    setPlan("");
    await loadCheckedIn();
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Clinical Consultations</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Assigned-doctor access only. Clinical notes are strictly append-only and versioned.
          </p>
        </div>
        <StatusBadge label="Doctor Workspace" variant="info" />
      </header>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Saved" : "Blocked"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Queue */}
        <section className="rounded-[12px] border border-[#E4E7EC] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#172033]">Checked-In Patients</h2>
          {checkedIn.length === 0 ? (
            <p className="mt-4 text-xs text-[#667085]">
              No patients currently checked in. Check in an appointment from Reception.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {checkedIn.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between rounded-[8px] border border-[#E4E7EC] p-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#172033]">{a.patients?.full_name ?? "Patient"}</p>
                    <p className="font-mono text-xs text-[#667085]">{a.patients?.patient_number}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => void handleStart(a.id)}
                    disabled={Boolean(consultationId)}
                  >
                    Start
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Right Clinical Editor */}
        <section className="space-y-6 lg:col-span-2">
          {!consultationId ? (
            <EmptyState
              title="Select a checked-in patient to begin"
              description="Starting a consultation transitions the appointment to In Consultation and opens the SOAP note editor."
            />
          ) : (
            <>
              <form
                onSubmit={handleSaveNote}
                className="space-y-4 rounded-[12px] border border-[#E4E7EC] bg-white p-6"
              >
                <Input
                  label="Chief Complaint"
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                />
                <Input
                  label="Examination Findings"
                  value={examination}
                  onChange={(e) => setExamination(e.target.value)}
                />
                <Input
                  label="Assessment"
                  value={assessment}
                  onChange={(e) => setAssessment(e.target.value)}
                />
                <Input
                  label="Treatment Plan"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                />
                <div className="flex flex-wrap gap-3">
                  <Button type="submit">Save Note Version</Button>
                  <Button type="button" variant="outline" onClick={() => void handleComplete()}>
                    Complete Consultation
                  </Button>
                </div>
              </form>

              <form
                onSubmit={handleAddDiagnosis}
                className="space-y-4 rounded-[12px] border border-[#E4E7EC] bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#172033]">Diagnoses (ICD-10)</h3>
                  <label className="flex items-center gap-2 text-xs text-[#667085]">
                    <input
                      type="checkbox"
                      checked={diagPrimary}
                      onChange={(e) => setDiagPrimary(e.target.checked)}
                      className="h-4 w-4 accent-[#315CFF]"
                    />
                    Primary diagnosis
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="ICD-10 Code (Optional)"
                    placeholder="K02.9"
                    value={icd10Code}
                    onChange={(e) => setIcd10Code(e.target.value)}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Diagnosis Label"
                      placeholder="Dental caries, unspecified"
                      value={diagLabel}
                      onChange={(e) => setDiagLabel(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <Button type="submit" size="sm" variant="secondary">
                  + Add Diagnosis
                </Button>

                {diagnoses.length > 0 && (
                  <ul className="space-y-2 pt-2">
                    {diagnoses.map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center justify-between rounded-[8px] border border-[#E4E7EC] bg-[#F7F8FA] px-3 py-2 text-xs"
                      >
                        <div>
                          {d.icd10_code && (
                            <span className="mr-2 font-mono font-semibold text-[#315CFF]">
                              {d.icd10_code}
                            </span>
                          )}
                          <span className="font-medium text-[#172033]">{d.label}</span>
                        </div>
                        {d.is_primary && <StatusBadge label="Primary" variant="info" />}
                      </li>
                    ))}
                  </ul>
                )}
              </form>
            </>
          )}

          {notes.length > 0 && (
            <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
              <h3 className="text-sm font-semibold text-[#172033]">Note Version History</h3>
              <ul className="mt-3 space-y-3">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-[8px] border border-[#E4E7EC] bg-[#F7F8FA] p-3 text-xs">
                    <span className="font-mono font-semibold text-[#315CFF]">v{n.version}</span> ·{" "}
                    <span className="text-[#172033]">{n.chief_complaint}</span>
                    {n.plan && <p className="mt-1 text-[#667085]">Plan: {n.plan}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
