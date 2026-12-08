import Link from "next/link";

export default function ClinicNotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">YARVO Health</p>
      <h1 className="mt-2 text-3xl font-bold text-[#172033]">Clinic not found</h1>
      <p className="mt-2 text-sm text-[#667085]">
        The clinic website you requested is not configured or has not been published yet.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-10 items-center rounded-[8px] bg-[#315CFF] px-4 text-sm font-medium text-white hover:bg-[#2449D8]"
      >
        Go to YARVO Home
      </Link>
    </main>
  );
}
