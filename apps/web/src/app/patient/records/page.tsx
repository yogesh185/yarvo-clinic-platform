import { EmptyState } from "@yarvo/ui";

export default function PatientRecordsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#172033]">Records &amp; Prescriptions</h1>
      <EmptyState
        title="No shared records yet"
        description="Clinic-permitted consultation summaries, prescriptions, and documents appear here."
      />
    </div>
  );
}
