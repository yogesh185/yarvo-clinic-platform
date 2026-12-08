"use client";

import * as React from "react";
import Link from "next/link";
import {
  Button,
  DataTable,
  Drawer,
  ErrorState,
  StatusBadge,
  Toast,
  cn,
  type DataTableColumn,
} from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface AppointmentRow {
  id: string;
  booking_reference: string;
  starts_at: string;
  ends_at: string;
  status: string;
  booking_source: string;
  patients: { id: string; patient_number: string; full_name: string } | null;
  doctors: { id: string; full_name: string } | null;
  clinic_services: { id: string; name: string } | null;
}

const STATUS_FILTERS = ["all", "confirmed", "checked_in", "in_consultation", "completed"] as const;

export default function ReceptionistAppointmentsPage() {
  const [appointments, setAppointments] = React.useState<AppointmentRow[]>([]);
  const [filter, setFilter] = React.useState<(typeof STATUS_FILTERS)[number]>("all");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<AppointmentRow | null>(null);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const qs = filter === "all" ? "" : `?status=${filter}`;
    const res = await apiFetch<{ appointments: AppointmentRow[] }>(`/api/v1/appointments${qs}`);
    if (res.error || !res.data) {
      setError(res.error?.message ?? "Unable to load appointments.");
      setLoading(false);
      return;
    }
    setAppointments(res.data.appointments);
    setLoading(false);
  }, [filter]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function runAction(id: string, action: "check-in" | "complete" | "cancel") {
    setToast(null);
    const res = await apiFetch(`/api/v1/appointments/${id}/${action}`, { method: "POST" });
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setToast({ type: "success", text: `Appointment ${action} succeeded.` });
    setSelected(null);
    await load();
  }

  const columns: DataTableColumn<AppointmentRow>[] = [
    {
      key: "time",
      header: "Time (IST)",
      render: (r) =>
        new Date(r.starts_at).toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Kolkata",
        }),
    },
    {
      key: "patient",
      header: "Patient",
      render: (r) => (
        <Link
          href={`/app/patients/${r.patients?.id ?? ""}`}
          className="font-medium text-[#315CFF] hover:underline"
        >
          {r.patients?.full_name ?? "—"} ({r.patients?.patient_number ?? ""})
        </Link>
      ),
    },
    { key: "doctor", header: "Doctor", render: (r) => r.doctors?.full_name ?? "—" },
    { key: "service", header: "Service", render: (r) => r.clinic_services?.name ?? "—" },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge
          label={r.status}
          variant={
            r.status === "completed"
              ? "success"
              : r.status === "cancelled" || r.status === "no_show"
                ? "error"
                : r.status === "checked_in"
                  ? "info"
                  : "warning"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (r) => (
        <div className="flex gap-2">
          {r.status === "confirmed" && (
            <Button size="sm" onClick={() => void runAction(r.id, "check-in")}>
              Check In
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setSelected(r)}>
            Details
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Reception &amp; Appointments</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Filter by status, check in arriving patients, and manage today&apos;s schedule.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors",
                filter === s
                  ? "bg-[#315CFF] text-white"
                  : "border border-[#E4E7EC] bg-white text-[#667085] hover:text-[#172033]",
              )}
            >
              {s.replace("_", " ")}
            </button>
          ))}
        </div>
      </header>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Updated" : "Action blocked"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      {error ? (
        <ErrorState description={error} onRetry={load} />
      ) : (
        <DataTable
          columns={columns}
          data={appointments}
          keyExtractor={(r) => r.id}
          loading={loading}
          emptyTitle="No appointments match this filter"
          emptyDescription="Bookings from your clinic website or reception will appear here."
        />
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.booking_reference ?? "Appointment Details"}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-xs text-[#667085]">Patient</p>
              <p className="font-medium text-[#172033]">{selected.patients?.full_name}</p>
            </div>
            <div>
              <p className="text-xs text-[#667085]">Doctor</p>
              <p className="font-medium text-[#172033]">{selected.doctors?.full_name}</p>
            </div>
            <div>
              <p className="text-xs text-[#667085]">Status</p>
              <StatusBadge label={selected.status} variant="info" className="mt-1" />
            </div>
            <div className="flex flex-wrap gap-2 pt-4">
              {selected.status === "confirmed" && (
                <Button onClick={() => void runAction(selected.id, "check-in")}>Check In</Button>
              )}
              {selected.status === "in_consultation" && (
                <Button onClick={() => void runAction(selected.id, "complete")}>Complete</Button>
              )}
              {(selected.status === "requested" || selected.status === "confirmed") && (
                <Button variant="danger" onClick={() => void runAction(selected.id, "cancel")}>
                  Cancel
                </Button>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
