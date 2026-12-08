"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Breadcrumbs, cn, type BreadcrumbItem } from "@yarvo/ui";

const PATIENT_NAV = [
  { href: "/patient/dashboard", label: "Overview" },
  { href: "/patient/appointments", label: "Appointments" },
  { href: "/patient/records", label: "Records & Prescriptions" },
  { href: "/patient/privacy", label: "Profile & Consent" },
] as const;

export default function PatientPortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const section = pathname.split("/")[2] ?? "dashboard";

  const crumbs: BreadcrumbItem[] = [
    { label: "Patient Portal", href: "/patient/dashboard" },
    ...(section !== "dashboard" ? [{ label: section.charAt(0).toUpperCase() + section.slice(1) }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      <header className="border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Link href="/patient/dashboard" className="text-base font-bold text-[#172033]">
            YARVO <span className="font-normal text-[#667085]">Patient Portal</span>
          </Link>
          <nav aria-label="Patient portal" className="flex flex-wrap gap-2">
            {PATIENT_NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-[#EEF2FF] text-[#315CFF]"
                      : "text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033]",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <Breadcrumbs
          items={crumbs}
          renderLink={(item, cls) => (
            <Link href={item.href ?? "/patient/dashboard"} className={cls}>
              {item.label}
            </Link>
          )}
        />
        {children}
      </main>
    </div>
  );
}
