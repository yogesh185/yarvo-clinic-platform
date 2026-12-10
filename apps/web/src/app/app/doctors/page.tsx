"use client";

import * as React from "react";
import {
  Button,
  Drawer,
  EmptyState,
  Input,
  Skeleton,
  StatusBadge,
  Toast,
} from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface DoctorScheduleRow {
  id: string;
  branch_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  is_active: boolean;
}

interface DoctorRow {
  id: string;
  full_name: string;
  qualification: string;
  specialty: string;
  registration_number: string | null;
  bio: string | null;
  is_active: boolean;
  doctor_schedules: DoctorScheduleRow[];
}

interface ScheduleDraft {
  dayOfWeek: number;
  label: string;
  isActive: boolean;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
}

const DAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function buildScheduleDraft(existing: DoctorScheduleRow[]): ScheduleDraft[] {
  return DAY_LABELS.map((label, dayOfWeek) => {
    const match = existing.find((s) => s.day_of_week === dayOfWeek);
    return {
      dayOfWeek,
      label,
      isActive: match ? match.is_active : false,
      startTime: match ? match.start_time.slice(0, 5) : "09:00",
      endTime: match ? match.end_time.slice(0, 5) : "17:00",
      slotDurationMinutes: match ? match.slot_duration_minutes : 20,
    };
  });
}

export default function DoctorsManagementPage() {
  const [doctors, setDoctors] = React.useState<DoctorRow[]>([]);
  const [primaryBranchId, setPrimaryBranchId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  // Add Doctor Drawer
  const [addOpen, setAddOpen] = React.useState(false);
  const [savingAdd, setSavingAdd] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [qualification, setQualification] = React.useState("");
  const [specialty, setSpecialty] = React.useState("");
  const [registrationNumber, setRegistrationNumber] = React.useState("");
  const [bio, setBio] = React.useState("");
  const [slotDurationMinutes, setSlotDurationMinutes] = React.useState(20);

  // Edit Schedule Drawer
  const [editingDoctor, setEditingDoctor] = React.useState<DoctorRow | null>(null);
  const [scheduleDraft, setScheduleDraft] = React.useState<ScheduleDraft[]>([]);
  const [savingSchedule, setSavingSchedule] = React.useState(false);

  const loadDoctors = React.useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ doctors: DoctorRow[]; primaryBranchId: string | null }>(
      "/api/v1/clinic/doctors",
    );
    if (res.data) {
      setDoctors(res.data.doctors);
      setPrimaryBranchId(res.data.primaryBranchId);
    } else if (res.error) {
      setToast({ type: "error", text: res.error.message });
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadDoctors();
  }, [loadDoctors]);

  async function handleAddDoctor(e: React.FormEvent) {
    e.preventDefault();
    setSavingAdd(true);
    setToast(null);
    const res = await apiFetch("/api/v1/clinic/doctors", {
      method: "POST",
      body: JSON.stringify({
        fullName,
        qualification,
        specialty,
        registrationNumber,
        bio,
        slotDurationMinutes,
        branchId: primaryBranchId ?? undefined,
      }),
    });
    setSavingAdd(false);
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setAddOpen(false);
    setFullName("");
    setQualification("");
    setSpecialty("");
    setRegistrationNumber("");
    setBio("");
    setSlotDurationMinutes(20);
    setToast({ type: "success", text: "Doctor added with default Mon–Sat 09:00–17:00 schedule." });
    await loadDoctors();
  }

  async function handleToggleActive(doc: DoctorRow) {
    const res = await apiFetch(`/api/v1/clinic/doctors/${doc.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !doc.is_active }),
    });
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setToast({
      type: "success",
      text: `${doc.full_name} marked ${!doc.is_active ? "active" : "inactive"}.`,
    });
    await loadDoctors();
  }

  function openScheduleEditor(doc: DoctorRow) {
    setEditingDoctor(doc);
    setScheduleDraft(buildScheduleDraft(doc.doctor_schedules ?? []));
  }

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDoctor) return;
    setSavingSchedule(true);
    const res = await apiFetch(`/api/v1/clinic/doctors/${editingDoctor.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        branchId: primaryBranchId ?? undefined,
        schedules: scheduleDraft.map((d) => ({
          dayOfWeek: d.dayOfWeek,
          startTime: d.startTime,
          endTime: d.endTime,
          slotDurationMinutes: d.slotDurationMinutes,
          isActive: d.isActive,
        })),
      }),
    });
    setSavingSchedule(false);
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setEditingDoctor(null);
    setToast({ type: "success", text: "Doctor schedule updated." });
    await loadDoctors();
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172033]">
            Doctors &amp; Schedules
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            Manage clinician profiles, qualifications, and weekly consultation slots.
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>+ Add Doctor</Button>
      </header>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Updated" : "Error"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : doctors.length === 0 ? (
        <EmptyState
          title="No doctors configured"
          description="Add your first doctor so patients can book appointments online."
          action={<Button onClick={() => setAddOpen(true)}>Add First Doctor</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {doctors.map((doc) => {
            const activeDays = (doc.doctor_schedules ?? [])
              .filter((s) => s.is_active)
              .map((s) => DAY_LABELS[s.day_of_week]?.slice(0, 3))
              .filter(Boolean);
            return (
              <div
                key={doc.id}
                className="flex flex-col justify-between rounded-[12px] border border-[#E4E7EC] bg-white p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-[#172033]">{doc.full_name}</h2>
                      <p className="text-xs font-medium text-[#315CFF]">
                        {doc.qualification} • {doc.specialty}
                      </p>
                    </div>
                    <StatusBadge
                      label={doc.is_active ? "Active" : "Inactive"}
                      variant={doc.is_active ? "success" : "neutral"}
                    />
                  </div>
                  {doc.registration_number && (
                    <p className="text-xs text-[#667085]">Reg: {doc.registration_number}</p>
                  )}
                  {doc.bio && <p className="text-xs text-[#667085]">{doc.bio}</p>}
                  <p className="pt-1 text-xs text-[#667085]">
                    <span className="font-medium text-[#172033]">Available: </span>
                    {activeDays.length > 0 ? activeDays.join(", ") : "No active schedule"}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E4E7EC] pt-3">
                  <Button size="sm" variant="secondary" onClick={() => openScheduleEditor(doc)}>
                    Edit Schedule
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleToggleActive(doc)}
                  >
                    {doc.is_active ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Drawer open={addOpen} onClose={() => setAddOpen(false)} title="Add Doctor">
        <form onSubmit={handleAddDoctor} className="space-y-4">
          <Input
            label="Full Name"
            placeholder="Dr. Ananya Sharma"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <Input
            label="Qualification"
            placeholder="BDS, MDS (Prosthodontics)"
            value={qualification}
            onChange={(e) => setQualification(e.target.value)}
            required
          />
          <Input
            label="Specialty"
            placeholder="Dental Surgeon"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            required
          />
          <Input
            label="Registration Number (Optional)"
            placeholder="MCI / DCI Reg No."
            value={registrationNumber}
            onChange={(e) => setRegistrationNumber(e.target.value)}
          />
          <Input
            label="Default Slot Duration (Minutes)"
            type="number"
            min={5}
            max={120}
            value={String(slotDurationMinutes)}
            onChange={(e) => setSlotDurationMinutes(Number(e.target.value) || 20)}
            required
          />
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#172033]">
              Short Bio (Optional)
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="10+ years of experience in painless restorative dentistry."
              className="w-full rounded-[8px] border border-[#E4E7EC] px-3 py-2 text-sm text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#315CFF]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingAdd}>
              Save Doctor
            </Button>
          </div>
        </form>
      </Drawer>

      <Drawer
        open={Boolean(editingDoctor)}
        onClose={() => setEditingDoctor(null)}
        title={editingDoctor ? `Schedule — ${editingDoctor.full_name}` : "Edit Schedule"}
      >
        <form onSubmit={handleSaveSchedule} className="space-y-3">
          {scheduleDraft.map((row, idx) => (
            <div
              key={row.dayOfWeek}
              className="rounded-[10px] border border-[#E4E7EC] bg-[#F7F8FA] p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-medium text-[#172033]">
                  <input
                    type="checkbox"
                    checked={row.isActive}
                    onChange={(e) => {
                      const next = [...scheduleDraft];
                      next[idx] = { ...row, isActive: e.target.checked };
                      setScheduleDraft(next);
                    }}
                    className="h-4 w-4 accent-[#315CFF]"
                  />
                  {row.label}
                </label>
                {row.isActive && (
                  <span className="text-xs text-[#667085]">{row.slotDurationMinutes}m slots</span>
                )}
              </div>

              {row.isActive && (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="time"
                    value={row.startTime}
                    onChange={(e) => {
                      const next = [...scheduleDraft];
                      next[idx] = { ...row, startTime: e.target.value };
                      setScheduleDraft(next);
                    }}
                    className="h-9 rounded-[8px] border border-[#E4E7EC] bg-white px-2 text-xs text-[#172033]"
                  />
                  <input
                    type="time"
                    value={row.endTime}
                    onChange={(e) => {
                      const next = [...scheduleDraft];
                      next[idx] = { ...row, endTime: e.target.value };
                      setScheduleDraft(next);
                    }}
                    className="h-9 rounded-[8px] border border-[#E4E7EC] bg-white px-2 text-xs text-[#172033]"
                  />
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={row.slotDurationMinutes}
                    onChange={(e) => {
                      const next = [...scheduleDraft];
                      next[idx] = {
                        ...row,
                        slotDurationMinutes: Number(e.target.value) || 20,
                      };
                      setScheduleDraft(next);
                    }}
                    className="h-9 rounded-[8px] border border-[#E4E7EC] bg-white px-2 text-xs text-[#172033]"
                  />
                </div>
              )}
            </div>
          ))}

          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="secondary" onClick={() => setEditingDoctor(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingSchedule}>
              Save Schedule
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
