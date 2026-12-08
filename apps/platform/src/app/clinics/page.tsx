import Link from "next/link";
import { StatusBadge } from "@yarvo/ui";

export default function PlatformClinicsPage() {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <header className="flex items-center justify-between border-b border-[#E4E7EC] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Clinic Tenants</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Metadata-only view. Suspend and restore actions require a logged reason.
          </p>
        </div>
        <Link href="/" className="text-sm font-medium text-[#315CFF] hover:underline">
          Back to Overview
        </Link>
      </header>
      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 text-sm text-[#667085]">
        <StatusBadge label="MFA + Super Admin Required" variant="info" className="mb-3" />
        <p>Connect Supabase platform credentials to manage live clinic tenants.</p>
      </div>
    </main>
  );
}
