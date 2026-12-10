"use client";

import * as React from "react";
import { EmptyState, Skeleton, StatusBadge } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface PatientRecordItem {
  id: string;
  clinicName: string;
  doctorName: string;
  completedAt: string;
  diagnoses: Array<{
    id: string;
    icd10Code: string;
    label: string;
    isPrimary: boolean;
  }>;
}

export default function PatientRecordsPage() {
  const [records, setRecords] = React.useState<PatientRecordItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function load() {
      setLoading(true);
      const res = await apiFetch<{ records: PatientRecordItem[] }>("/api/v1/patient/records");
      if (res.data) {
        setRecords(res.data.records);
      }
      setLoading(false);
    }
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-[#172033]">
        Records &amp; Prescriptions
      </h1>

      {loading ? (
        <Skeleton className="h-32 w-full" />
      ) : records.length === 0 ? (
        <EmptyState
          title="No shared records yet"
          description="Clinic-permitted consultation summaries, prescriptions, and documents appear here."
        />
      ) : (
        <div className="space-y-4">
          {records.map((rec) => (
            <div
              key={rec.id}
              className="rounded-[12px] border border-[#E4E7EC] bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#172033]">{rec.clinicName}</h2>
                  <p className="text-xs text-[#667085]">
                    Consulted with {rec.doctorName} ·{" "}
                    {new Date(rec.completedAt).toLocaleDateString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      dateStyle: "medium",
                    })}
                  </p>
                </div>
                <StatusBadge label="Completed" variant="success" />
              </div>

              {rec.diagnoses.length > 0 ? (
                <ul className="space-y-1.5 border-t border-[#E4E7EC] pt-3">
                  {rec.diagnoses.map((d) => (
                    <li key={d.id} className="flex items-center justify-between text-sm">
                      <span className="text-[#172033]">
                        {d.icd10Code && (
                          <span className="mr-2 font-mono text-xs text-[#315CFF]">
                            {d.icd10Code}
                          </span>
                        )}
                        {d.label}
                      </span>
                      {d.isPrimary && <StatusBadge label="Primary" variant="info" />}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#667085]">Consultation completed without listed diagnoses.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
