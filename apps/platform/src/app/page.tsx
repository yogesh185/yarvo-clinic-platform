import Link from "next/link";
import { StatusBadge } from "@yarvo/ui";

export default function PlatformHomePage() {
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
            YARVO Internal Console
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#172033]">Platform Administration</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Isolated from clinic hostnames. Mandatory MFA (aal2) &amp; break-glass PHI auditing.
          </p>
        </div>
        <StatusBadge label="Operational" variant="success" />
      </header>

      <nav className="grid gap-4 md:grid-cols-3">
        <Link
          href="/clinics"
          className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 hover:border-[#315CFF]"
        >
          <h2 className="text-base font-semibold text-[#172033]">Clinics &amp; Tenants</h2>
          <p className="mt-1 text-sm text-[#667085]">
            Inspect tenant metadata, subscriptions, domains, and suspend/restore actions.
          </p>
        </Link>
        <Link
          href="/support"
          className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 hover:border-[#315CFF]"
        >
          <h2 className="text-base font-semibold text-[#172033]">Support &amp; Break-Glass</h2>
          <p className="mt-1 text-sm text-[#667085]">
            Manage clinic support tickets without exposing patient PHI by default.
          </p>
        </Link>
        <Link
          href="/system-health"
          className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 hover:border-[#315CFF]"
        >
          <h2 className="text-base font-semibold text-[#172033]">System Health</h2>
          <p className="mt-1 text-sm text-[#667085]">
            Database, worker queue, and platform availability metrics.
          </p>
        </Link>
      </nav>
    </main>
  );
}
