"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  Button,
  DataTable,
  Drawer,
  ErrorState,
  Input,
  Select,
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

interface FormOptions {
  primaryBranchId: string | null;
  doctors: Array<{ id: string; full_name: string; qualification: string }>;
  services: Array<{ id: string; name: string; duration_minutes: number }>;
  patients: Array<{ id: string; patient_number: string; full_name: string }>;
}

const STATUS_FILTERS = ["all", "confirmed", "checked_in", "in_consultation", "completed"] as const;

export default function ReceptionistAppointmentsPage() {
  const [appointments, setAppointments] = React.useState<AppointmentRow[]>([]);
  const [filter, setFilter] = React.useState<(typeof STATUS_FILTERS)[number]>("all");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<AppointmentRow | null>(null);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  // New Appointment Drawer state
  const [newOpen, setNewOpen] = React.useState(false);
  const [options, setOptions] = React.useState<FormOptions | null>(null);
  const [patientId, setPatientId] = React.useState("");
  const [doctorId, setDoctorId] = React.useState("");
  const [serviceId, setServiceId] = React.useState("");
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [slots, setSlots] = React.useState<Array<{ startsAt: string; labelIst: string }>>([]);
  const [startsAt, setStartsAt] = React.useState("");
  const [bookingLoading, setBookingLoading] = React.useState(false);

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

  async function openNewBooking() {
    setNewOpen(true);
    if (!options) {
      const res = await apiFetch<FormOptions>("/api/v1/appointments/form-options");
      if (res.data) {
        setOptions(res.data);
        if (res.data.patients[0]) setPatientId(res.data.patients[0].id);
        if (res.data.doctors[0]) setDoctorId(res.data.doctors[0].id);
        if (res.data.services[0]) setServiceId(res.data.services[0].id);
      }
    }
  }

  async function loadSlots() {
    if (!options?.primaryBranchId || !doctorId || !serviceId || !date) return;
    const res = await apiFetch<{ slots: Array<{ startsAt: string; labelIst: string }> }>(
      `/api/v1/appointments/availability?branchId=${options.primaryBranchId}&doctorId=${doctorId}&serviceId=${serviceId}&date=${date}`,
    );
    setSlots(res.data?.slots ?? []);
    setStartsAt(res.data?.slots[0]?.startsAt ?? "");
  }

  async function handleBookNew(e: React.FormEvent) {
    e.preventDefault();
    if (!options?.primaryBranchId || !patientId || !doctorId || !serviceId || !startsAt) return;
    setBookingLoading(true);
    setToast(null);
    const res = await apiFetch<{ booking_reference: string }>("/api/v1/appointments", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        branchId: options.primaryBranchId,
        patientId,
        doctorId,
        serviceId,
        startsAt,
        bookingSource: "reception",
      }),
    });
    setBookingLoading(false);
    if (res.error || !res.data) {
      setToast({ type: "error", text: res.error?.message ?? "Booking failed." });
      return;
    }
    setNewOpen(false);
    setToast({ type: "success", text: `Appointment ${res.data.booking_reference} booked.` });
    await load();
  }

  async function runAction(id: string, action: "check-in" | "complete" | "cancel") {
    setToast(null);
    const res = await apiFetch<{ tokenNumber?: number }>(`/api/v1/appointments/${id}/${action}`, {
      method: "POST",
    });
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    const msg =
      action === "check-in" && res.data?.tokenNumber
        ? `Checked in — Issued Queue Token #${res.data.tokenNumber}.`
        : `Appointment ${action} succeeded.`;
    setToast({ type: "success", text: msg });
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
            Book walk-ins, check in arriving patients to issue live tokens, and manage today&apos;s schedule.
          </p>
        </div>

        <Button size="sm" onClick={() => void openNewBooking()}>
          <Plus className="h-4 w-4" />
          New Appointment
        </Button>
      </header>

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
          emptyDescription="Book a walk-in appointment or share your public booking page."
        />
      )}

      {/* Detail Drawer */}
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
                <Button onClick={() => void runAction(selected.id, "check-in")}>Check In &amp; Issue Token</Button>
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

      {/* New Appointment Drawer */}
      <Drawer open={newOpen} onClose={() => setNewOpen(false)} title="Book New Appointment">
        <form onSubmit={handleBookNew} className="space-y-4">
          <Select
            label="Patient"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            options={(options?.patients ?? []).map((p) => ({
              value: p.id,
              label: `${p.full_name} (${p.patient_number})`,
            }))}
          />
          <Select
            label="Service"
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            options={(options?.services ?? []).map((s) => ({
              value: s.id,
              label: `${s.name} (${s.duration_minutes}m)`,
            }))}
          />
          <Select
            label="Doctor"
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
            options={(options?.doctors ?? []).map((d) => ({
              value: d.id,
              label: d.full_name,
            }))}
          />
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <Button type="button" variant="outline" onClick={() => void loadSlots()}>
              Check Slots
            </Button>
          </div>
          {slots.length > 0 && (
            <Select
              label="Available Time (IST)"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              options={slots.map((s) => ({ value: s.startsAt, label: s.labelIst }))}
            />
          )}
          <Button type="submit" loading={bookingLoading} disabled={!startsAt} className="w-full">
            Confirm Walk-In Booking
          </Button>
        </form>
      </Drawer>
    </div>
  );
}
