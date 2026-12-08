"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Button, ErrorState, Input, Select, Skeleton, StatusBadge, Toast } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";
import type { PublicClinicDto } from "@/modules/public-site/allowlist";

interface SlotItem {
  startsAt: string;
  endsAt: string;
  labelIst: string;
}

export default function PublicBookingFlowPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug;

  const [clinic, setClinic] = React.useState<PublicClinicDto | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [step, setStep] = React.useState(1);
  const [serviceId, setServiceId] = React.useState("");
  const [doctorId, setDoctorId] = React.useState("");
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [slots, setSlots] = React.useState<SlotItem[]>([]);
  const [slotsLoading, setSlotsLoading] = React.useState(false);
  const [startsAt, setStartsAt] = React.useState("");
  const [patientName, setPatientName] = React.useState("");
  const [patientPhone, setPatientPhone] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function loadClinic() {
      setLoading(true);
      const res = await apiFetch<PublicClinicDto>(`/api/v1/public/clinic/${slug}`);
      if (res.error || !res.data) {
        setError(res.error?.message ?? "Clinic not found.");
        setLoading(false);
        return;
      }
      setClinic(res.data);
      if (res.data.services[0]) setServiceId(res.data.services[0].id);
      if (res.data.doctors[0]) setDoctorId(res.data.doctors[0].id);
      setLoading(false);
    }
    void loadClinic();
  }, [slug]);

  async function loadAvailability() {
    if (!doctorId || !serviceId || !date) return;
    setSlotsLoading(true);
    setStartsAt("");
    const res = await apiFetch<{ slots: SlotItem[] }>(
      `/api/v1/public/clinic/${slug}/availability?doctorId=${doctorId}&serviceId=${serviceId}&date=${date}`,
    );
    setSlots(res.data?.slots ?? []);
    setSlotsLoading(false);
  }

  async function handleConfirm() {
    setSubmitting(true);
    setSubmitError(null);
    const idempotencyKey = crypto.randomUUID();
    const res = await apiFetch<{ bookingReference: string; status: string }>(
      `/api/v1/public/clinic/${slug}/book`,
      {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({
          doctorId,
          serviceId,
          startsAt,
          patientName,
          patientPhone,
        }),
      },
    );
    setSubmitting(false);
    if (res.error || !res.data) {
      setSubmitError(res.error?.message ?? "Unable to confirm appointment.");
      return;
    }
    router.push(`/appointment/${res.data.bookingReference}?status=${res.data.status}`);
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-2xl space-y-4 px-6 py-10">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (error || !clinic) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-10">
        <ErrorState description={error ?? "Clinic unavailable."} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-10">
      <header className="border-b border-[#E4E7EC] pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
          Step {step} of 6
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#172033]">Book at {clinic.name}</h1>
        <StatusBadge
          label={clinic.autoConfirm ? "Instant Confirmation" : "Requires Clinic Approval"}
          variant="info"
          className="mt-2"
        />
      </header>

      {submitError && (
        <Toast variant="error" title="Booking failed" description={submitError} />
      )}

      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 space-y-6">
        {step === 1 && (
          <div className="space-y-4">
            <Select
              label="1. Select Service"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              options={clinic.services.map((s) => ({
                value: s.id,
                label: `${s.name} (${s.durationMinutes} mins — ₹${(s.amountPaise / 100).toFixed(0)})`,
              }))}
            />
            <Button onClick={() => setStep(2)} disabled={!serviceId}>Continue</Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <Select
              label="2. Select Doctor"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              options={clinic.doctors.map((d) => ({
                value: d.id,
                label: `${d.fullName} (${d.qualification})`,
              }))}
            />
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={() => setStep(3)} disabled={!doctorId}>Continue</Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <Input
              label="3. Select Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button
                onClick={() => {
                  setStep(4);
                  void loadAvailability();
                }}
              >
                Check Available Times
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <p className="text-sm font-medium text-[#172033]">4. Select Available Time (IST)</p>
            {slotsLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : slots.length === 0 ? (
              <p className="text-sm text-[#667085]">No slots available on this date. Try another date.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {slots.map((s) => (
                  <Button
                    key={s.startsAt}
                    variant={startsAt === s.startsAt ? "primary" : "outline"}
                    size="sm"
                    onClick={() => setStartsAt(s.startsAt)}
                  >
                    {s.labelIst}
                  </Button>
                ))}
              </div>
            )}
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
              <Button onClick={() => setStep(5)} disabled={!startsAt}>Continue</Button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <Input
              label="5. Patient Full Name"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Aarav Mehta"
            />
            <Input
              label="Mobile Number (10 digits)"
              required
              value={patientPhone}
              onChange={(e) => setPatientPhone(e.target.value)}
              placeholder="9876543210"
            />
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(4)}>Back</Button>
              <Button onClick={() => setStep(6)} disabled={!patientName || patientPhone.length !== 10}>
                Review Booking
              </Button>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[#172033]">6. Confirm Appointment</h2>
            <p className="text-sm text-[#667085]">
              Patient: <strong className="text-[#172033]">{patientName}</strong> · Date: {date}
            </p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(5)}>Back</Button>
              <Button onClick={handleConfirm} loading={submitting}>
                Confirm Appointment
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
