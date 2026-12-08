"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { ErrorState, Skeleton, StatusBadge, Tabs } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface PatientProfilePayload {
  id: string;
  patientNumber: string;
  fullName: string;
  dateOfBirth: string | null;
  phone: string | null;
  email: string | null;
  addressLine1: string;
  city: string;
  pincode: string;
  status: string;
  canViewClinicalRecords: boolean;
}

export default function PatientProfilePage() {
  const params = useParams<{ patientId: string }>();
  const [patient, setPatient] = React.useState<PatientProfilePayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function load() {
      setLoading(true);
      const res = await apiFetch<PatientProfilePayload>(`/api/v1/patients/${params.patientId}`);
      if (res.error || !res.data) {
        setError(res.error?.message ?? "Unable to load patient profile.");
        setLoading(false);
        return;
      }
      setPatient(res.data);
      setLoading(false);
    }
    void load();
  }, [params.patientId]);

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl space-y-4 px-6 py-10">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </main>
    );
  }

  if (error || !patient) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10">
        <ErrorState description={error ?? "Patient not found."} />
      </main>
    );
  }

  const tabs = [
    {
      id: "overview",
      label: "Overview",
      content: (
        <dl className="grid gap-4 text-sm md:grid-cols-2">
          <div>
            <dt className="text-xs text-[#667085]">Patient Number</dt>
            <dd className="font-mono font-medium text-[#172033]">{patient.patientNumber}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#667085]">Mobile</dt>
            <dd className="font-medium text-[#172033]">{patient.phone ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#667085]">Email</dt>
            <dd className="font-medium text-[#172033]">{patient.email ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#667085]">Address</dt>
            <dd className="font-medium text-[#172033]">
              {[patient.addressLine1, patient.city, patient.pincode].filter(Boolean).join(", ") || "—"}
            </dd>
          </div>
        </dl>
      ),
    },
    {
      id: "consent",
      label: "Consent",
      content: (
        <p className="text-sm text-[#667085]">
          DPDP Act 2023 treatment &amp; booking consent recorded.
        </p>
      ),
    },
    ...(patient.canViewClinicalRecords
      ? [
          {
            id: "consultations",
            label: "Consultations",
            content: (
              <p className="text-sm text-[#667085]">
                Clinical consultations and prescriptions (doctor-authorized view).
              </p>
            ),
          },
        ]
      : []),
  ];

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <header className="flex items-center justify-between border-b border-[#E4E7EC] pb-5">
        <div>
          <p className="font-mono text-xs text-[#667085]">{patient.patientNumber}</p>
          <h1 className="text-2xl font-bold text-[#172033]">{patient.fullName}</h1>
        </div>
        <StatusBadge label={patient.status} variant="success" />
      </header>

      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
        <Tabs items={tabs} />
      </div>
    </main>
  );
}
