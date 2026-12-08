import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-start justify-center px-6 py-16">
      <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#315CFF]">
        YARVO Health Platform — M0 Foundation
      </span>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#172033]">
        Clinic Operating System
      </h1>
      <p className="mt-2 max-w-xl text-base text-[#667085]">
        Multi-tenant SaaS for dental, general physician, and physiotherapy clinics in India.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/dev/ui"
          className="inline-flex h-10 items-center rounded-[8px] bg-[#315CFF] px-4 text-sm font-medium text-white hover:bg-[#2449D8]"
        >
          View UI Kit (/dev/ui)
        </Link>
        <Link
          href="/api/v1/health"
          className="inline-flex h-10 items-center rounded-[8px] border border-[#E4E7EC] bg-white px-4 text-sm font-medium text-[#172033] hover:bg-[#F7F8FA]"
        >
          API Health (/api/v1/health)
        </Link>
      </div>
    </main>
  );
}
