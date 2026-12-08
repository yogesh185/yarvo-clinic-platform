import { StatusBadge } from "@yarvo/ui";

export default function PatientPrivacyPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#172033]">Profile &amp; DPDP Consent</h1>
        <StatusBadge label="DPDP Act 2023" variant="success" />
      </div>
      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 text-sm text-[#667085]">
        Manage your communication preferences and review consent granted to your clinic.
      </div>
    </div>
  );
}
