import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge, YarvoLogo } from "@yarvo/ui";
import { createSupabaseAdminClient } from "@/infrastructure/supabase/server";

export default async function AppointmentConfirmationPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  const admin = createSupabaseAdminClient();

  const { data: appt } = await admin
    .from("appointments")
    .select(
      "id, booking_reference, starts_at, ends_at, status, tenants(name, slug), doctors(full_name), clinic_services(name)",
    )
    .eq("booking_reference", reference)
    .maybeSingle();

  if (!appt) {
    notFound();
  }

  const { data: queueEntry } = await admin
    .from("queue_entries")
    .select("token_number, public_token")
    .eq("appointment_id", appt.id)
    .maybeSingle();

  const tenant = Array.isArray(appt.tenants) ? appt.tenants[0] : appt.tenants;
  const doctor = Array.isArray(appt.doctors) ? appt.doctors[0] : appt.doctors;
  const service = Array.isArray(appt.clinic_services) ? appt.clinic_services[0] : appt.clinic_services;

  const formattedDate = new Date(appt.starts_at).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-12">
      <div className="rounded-[16px] border border-[#E4E7EC] bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between">
          <YarvoLogo />
          <StatusBadge
            label={appt.status.replace("_", " ")}
            variant={appt.status === "confirmed" || appt.status === "checked_in" ? "success" : "warning"}
          />
        </div>

        <h1 className="mt-6 text-2xl font-bold text-[#172033]">Appointment Details</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Reference:{" "}
          <span className="font-mono font-semibold text-[#172033]">{appt.booking_reference}</span>
        </p>

        <dl className="mt-6 space-y-3 rounded-[12px] border border-[#E4E7EC] bg-[#F7F8FA] p-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-[#667085]">Clinic</dt>
            <dd className="font-medium text-[#172033]">{tenant?.name ?? "Clinic"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[#667085]">Service</dt>
            <dd className="font-medium text-[#172033]">{service?.name ?? "Consultation"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[#667085]">Doctor</dt>
            <dd className="font-medium text-[#172033]">{doctor?.full_name ?? "Doctor"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[#667085]">Time (IST)</dt>
            <dd className="font-medium text-[#172033]">{formattedDate}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          {queueEntry?.public_token && (
            <Link
              href={`/queue/${queueEntry.public_token}`}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-[8px] bg-[#315CFF] px-4 text-sm font-medium text-white hover:bg-[#2449D8]"
            >
              Track Token #{queueEntry.token_number}
            </Link>
          )}
          <Link
            href={tenant?.slug ? `/c/${tenant.slug}` : "/"}
            className="inline-flex h-10 flex-1 items-center justify-center rounded-[8px] border border-[#E4E7EC] px-4 text-sm font-medium text-[#172033] hover:bg-[#F7F8FA]"
          >
            Back to Clinic
          </Link>
        </div>
      </div>
    </main>
  );
}
