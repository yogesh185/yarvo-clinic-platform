import Link from "next/link";
import { StatusBadge } from "@yarvo/ui";

export default async function AppointmentConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { reference } = await params;
  const { status = "confirmed" } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-12">
      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-8 text-center shadow-sm">
        <StatusBadge
          label={status === "confirmed" ? "Confirmed" : "Requested"}
          variant={status === "confirmed" ? "success" : "warning"}
        />
        <h1 className="mt-4 text-2xl font-bold text-[#172033]">Appointment Booked</h1>
        <p className="mt-2 text-sm text-[#667085]">
          Your booking reference is{" "}
          <span className="font-mono font-semibold text-[#172033]">{reference}</span>.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center rounded-[8px] border border-[#E4E7EC] px-4 text-sm font-medium text-[#172033] hover:bg-[#F7F8FA]"
        >
          Done
        </Link>
      </div>
    </main>
  );
}
