import { EmptyState } from "@yarvo/ui";

export default function PatientAppointmentsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#172033]">My Appointments</h1>
      <EmptyState
        title="No appointments found"
        description="Your confirmed, checked-in, and completed clinic visits will appear here."
      />
    </div>
  );
}
