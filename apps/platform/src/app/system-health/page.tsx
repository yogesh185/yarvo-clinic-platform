import Link from "next/link";
import { StatusBadge } from "@yarvo/ui";

export default function PlatformHealthPage() {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <header className="flex items-center justify-between border-b border-[#E4E7EC] pb-5">
        <h1 className="text-2xl font-bold text-[#172033]">System Health</h1>
        <Link href="/" className="text-sm font-medium text-[#315CFF] hover:underline">
          Back to Overview
        </Link>
      </header>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
          <p className="text-xs text-[#667085]">Database Region</p>
          <p className="mt-1 font-semibold text-[#172033]">ap-south-1 (Mumbai)</p>
          <StatusBadge label="Healthy" variant="success" className="mt-2" />
        </div>
        <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
          <p className="text-xs text-[#667085]">Web &amp; API</p>
          <p className="mt-1 font-semibold text-[#172033]">Next.js App Router</p>
          <StatusBadge label="Healthy" variant="success" className="mt-2" />
        </div>
        <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
          <p className="text-xs text-[#667085]">Background Worker</p>
          <p className="mt-1 font-semibold text-[#172033]">Notifications &amp; Jobs</p>
          <StatusBadge label="Healthy" variant="success" className="mt-2" />
        </div>
      </div>
    </main>
  );
}
