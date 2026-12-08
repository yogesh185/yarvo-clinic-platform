"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Building2, LifeBuoy, ShieldCheck } from "lucide-react";
import { Breadcrumbs, StatusBadge, cn, type BreadcrumbItem } from "@yarvo/ui";

const PLATFORM_NAV = [
  { href: "/", label: "Overview", icon: ShieldCheck },
  { href: "/clinics", label: "Clinic Tenants", icon: Building2 },
  { href: "/support", label: "Support Tickets", icon: LifeBuoy },
  { href: "/system-health", label: "System Health", icon: Activity },
] as const;

export function PlatformAppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const seg = pathname.split("/").filter(Boolean)[0];
  const crumbs: BreadcrumbItem[] = [
    { label: "Platform Admin", href: "/" },
    ...(seg ? [{ label: seg.replace("-", " ") }] : [{ label: "Overview" }]),
  ];

  return (
    <div className="flex min-h-screen bg-[#F7F8FA]">
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-[#E4E7EC] bg-white p-4 md:flex">
        <div className="space-y-6">
          <div className="px-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">YARVO SaaS</p>
            <p className="text-base font-bold text-[#172033]">Platform Console</p>
          </div>
          <nav aria-label="Platform sidebar" className="space-y-1">
            {PLATFORM_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors",
                    active ? "bg-[#EEF2FF] text-[#315CFF]" : "text-[#172033] hover:bg-[#F7F8FA]",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
        <StatusBadge label="MFA Enforced (aal2)" variant="info" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-[#E4E7EC] bg-white px-6">
          <Breadcrumbs
            items={crumbs}
            renderLink={(item, cls) => (
              <Link href={item.href ?? "/"} className={cls}>
                {item.label}
              </Link>
            )}
          />
          <StatusBadge label="ap-south-1" variant="success" />
        </header>
        <div className="flex-1 p-6">{children}</div>
      </div>
    </div>
  );
}
