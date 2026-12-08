import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { YarvoLogo } from "@yarvo/ui";

export function AuthSplitShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-[#F7F8FA] lg:grid-cols-2">
      {/* Left: Form Column */}
      <div className="flex flex-col justify-between bg-white px-6 py-8 sm:px-12 lg:px-16">
        <Link href="/" className="w-fit">
          <YarvoLogo showSubtitle />
        </Link>

        <div className="mx-auto my-8 w-full max-w-md">
          <h1 className="text-2xl font-bold tracking-tight text-[#172033] sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-[#667085]">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>

        <p className="text-xs text-[#667085]">
          © {new Date().getFullYear()} YARVO Health · Built for Indian Clinics
        </p>
      </div>

      {/* Right: Visual & Trust Column */}
      <div className="relative hidden overflow-hidden bg-[#172033] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src="/images/auth-clinic-bg.jpg"
          alt="Modern sunlit clinic reception"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#172033] via-[#172033]/65 to-[#315CFF]/30" />

        <div className="relative z-10">
          <YarvoLogo variant="light" />
        </div>

        <div className="relative z-10 max-w-md space-y-6 text-white">
          <p className="text-2xl font-semibold leading-snug">
            &ldquo;Our clinic website, appointment slots, and live patient tokens run smoothly
            without a single missed booking.&rdquo;
          </p>
          <ul className="space-y-2.5 text-sm text-white/90">
            {[
              "2-minute self-serve clinic setup",
              "Zero-conflict IST appointment engine",
              "DPDP Act ready isolation & encrypted contacts",
            ].map((point) => (
              <li key={point} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#93C5FD]" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
