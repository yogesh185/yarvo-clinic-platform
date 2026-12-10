"use client";

import * as React from "react";
import Link from "next/link";
import { Button, EmptyState, Skeleton, StatusBadge, Toast } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface PatientAppointment {
  id: string;
  startsAt: string;
  status: string;
  bookingReference: string;
  clinicName: string;
  doctorName: string;
  serviceName: string;
  tokenNumber: number | null;
  publicToken: string | null;
}

export default function PatientAppointmentsPage() {
  const [appointments, setAppointments] = React.useState<PatientAppointment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ appointments: PatientAppointment[] }>("/api/v1/patient/appointments");
    if (res.data) {
      setAppointments(res.data.appointments);
    } else if (res.error) {
      setToast({ type: "error", text: res.error.message });
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function handleCancel(id: string) {
    const res = await apiFetch(`/api/v1/patient/appointments/${id}/cancel`, {
      method: "POST",
    });
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setToast({ type: "success", text: "Appointment cancelled." });
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-[#172033]">My Appointments</h1>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Updated" : "Notice"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : appointments.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Your confirmed, checked-in, and completed clinic visits will appear here."
        />
      ) : (
        <div className="space-y-3">
          {appointments.map((appt) => (
            <div
              key={appt.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#E4E7EC] bg-white p-5"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#172033]">{appt.clinicName}</span>
                  <StatusBadge
                    label={appt.status.replace("_", " ").toUpperCase()}
                    variant={
                      appt.status === "completed" || appt.status === "checked_in"
                        ? "success"
                        : appt.status === "cancelled"
                          ? "error"
                          : "info"
                    }
                  />
                </div>
                <p className="text-sm text-[#667085]">
                  {appt.serviceName} · {appt.doctorName}
                </p>
                <p className="text-xs text-[#667085]">
                  {new Date(appt.startsAt).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}{" "}
                  · Ref <span className="font-mono">{appt.bookingReference}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {appt.publicToken && appt.status === "checked_in" && (
                  <Link href={`/queue/${appt.publicToken}`}>
                    <Button size="sm">Track Token #{appt.tokenNumber}</Button>
                  </Link>
                )}
                <Link href={`/appointment/${appt.bookingReference}`}>
                  <Button size="sm" variant="secondary">
                    Details
                  </Button>
                </Link>
                {["requested", "confirmed"].includes(appt.status) && (
                  <Button size="sm" variant="ghost" onClick={() => void handleCancel(appt.id)}>
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
