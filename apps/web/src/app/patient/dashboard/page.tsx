import Link from "next/link";
import { Button, EmptyState, StatusBadge } from "@yarvo/ui";

export default function PatientDashboardPage() {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Your Health Summary</h1>
          <p className="mt-1 text-sm text-[#667085]">
            View upcoming clinic visits, live queue status, and permitted records.
          </p>
        </div>
        <StatusBadge label="No App Required" variant="info" />
      </header>

      <EmptyState
        title="No upcoming appointments"
        description="Book an appointment directly from your clinic's website or view past visits."
        action={
          <Link href="/patient/appointments">
            <Button size="sm">View Appointments</Button>
          </Link>
        }
      />
    </div>
  );
}
