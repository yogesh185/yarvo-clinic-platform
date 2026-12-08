"use client";

import * as React from "react";
import { Button, Input, StatusBadge, Toast } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

export default function ConsultationsWorkspacePage() {
  const [appointmentId, setAppointmentId] = React.useState("");
  const [consultationId, setConsultationId] = React.useState<string | null>(null);
  const [chiefComplaint, setChiefComplaint] = React.useState("");
  const [assessment, setAssessment] = React.useState("");
  const [plan, setPlan] = React.useState("");
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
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
    setToast({ type: "success", text: "Consultation started." });
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!consultationId) return;
    const res = await apiFetch<{ version: number }>(
      `/api/v1/consultations/${consultationId}/notes`,
      {
        method: "POST",
        body: JSON.stringify({ chiefComplaint, assessment, plan }),
      },
    );
    if (res.error || !res.data) {
      setToast({ type: "error", text: res.error?.message ?? "Unable to save note." });
      return;
    }
    setToast({ type: "success", text: `Saved note version v${res.data.version}.` });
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
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <header className="flex items-center justify-between border-b border-[#E4E7EC] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Clinical Consultations</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Assigned doctor access only. Clinical notes are strictly append-only and versioned.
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

      {!consultationId ? (
        <form onSubmit={handleStart} className="flex gap-3 rounded-[12px] border border-[#E4E7EC] bg-white p-6">
          <div className="flex-1">
            <Input
              label="Checked-In Appointment ID"
              required
              value={appointmentId}
              onChange={(e) => setAppointmentId(e.target.value)}
              placeholder="UUID of checked-in appointment"
            />
          </div>
          <div className="self-end">
            <Button type="submit">Start Consultation</Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSaveNote} className="space-y-4 rounded-[12px] border border-[#E4E7EC] bg-white p-6">
          <Input
            label="Chief Complaint"
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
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
          <div className="flex gap-3">
            <Button type="submit">Save Note Version</Button>
            <Button type="button" variant="outline" onClick={() => void handleComplete()}>
              Complete Consultation
            </Button>
          </div>
        </form>
      )}
    </main>
  );
}
