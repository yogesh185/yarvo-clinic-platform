"use client";

import * as React from "react";
import { EmptyState, Skeleton, StatusBadge, Toast } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface ConsentItem {
  purpose: "treatment_and_booking" | "appointment_reminders" | "whatsapp_updates";
  granted: boolean;
  updatedAt: string | null;
}

interface ClinicConsentGroup {
  tenantId: string;
  patientId: string;
  clinicName: string;
  patientNumber: string;
  consents: ConsentItem[];
}

const PURPOSE_LABELS: Record<ConsentItem["purpose"], { title: string; desc: string }> = {
  treatment_and_booking: {
    title: "Treatment & Appointment Booking",
    desc: "Required to schedule consultations and maintain your clinic record.",
  },
  appointment_reminders: {
    title: "Appointment Reminders (Email / SMS)",
    desc: "Receive timely reminders and token readiness alerts before your visit.",
  },
  whatsapp_updates: {
    title: "WhatsApp Visit Updates",
    desc: "Opt in to receive queue updates and visit confirmations on WhatsApp.",
  },
};

export default function PatientPrivacyPage() {
  const [clinics, setClinics] = React.useState<ClinicConsentGroup[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ clinics: ClinicConsentGroup[] }>("/api/v1/patient/consents");
    if (res.data) {
      setClinics(res.data.clinics);
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function handleToggle(
    tenantId: string,
    patientId: string,
    purpose: ConsentItem["purpose"],
    granted: boolean,
  ) {
    const res = await apiFetch("/api/v1/patient/consents", {
      method: "PATCH",
      body: JSON.stringify({ tenantId, patientId, purpose, granted }),
    });
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setToast({ type: "success", text: "Consent preference updated." });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-[#172033]">
          Profile &amp; DPDP Consent
        </h1>
        <StatusBadge label="DPDP Act 2023" variant="success" />
      </div>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Updated" : "Error"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : clinics.length === 0 ? (
        <EmptyState
          title="No clinic consent records yet"
          description="Once you book an appointment with a clinic using this email, your DPDP consent controls will appear here."
        />
      ) : (
        <div className="space-y-4">
          {clinics.map((c) => (
            <div
              key={`${c.tenantId}-${c.patientId}`}
              className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
                <div>
                  <h2 className="text-base font-semibold text-[#172033]">{c.clinicName}</h2>
                  <p className="font-mono text-xs text-[#667085]">Patient #{c.patientNumber}</p>
                </div>
              </div>

              <div className="space-y-3">
                {c.consents.map((item) => {
                  const meta = PURPOSE_LABELS[item.purpose];
                  return (
                    <label
                      key={item.purpose}
                      className="flex items-start justify-between gap-4 rounded-[8px] border border-[#E4E7EC] p-3 cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#172033]">{meta.title}</p>
                        <p className="text-xs text-[#667085]">{meta.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={item.granted}
                        onChange={(e) =>
                          void handleToggle(
                            c.tenantId,
                            c.patientId,
                            item.purpose,
                            e.target.checked,
                          )
                        }
                        className="mt-1 h-4 w-4 accent-[#315CFF]"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
