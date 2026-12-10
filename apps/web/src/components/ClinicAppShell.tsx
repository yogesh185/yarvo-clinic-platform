"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BriefcaseMedical,
  Calendar,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Stethoscope,
  Ticket,
  Users,
  UserCog,
} from "lucide-react";
import type { PermissionKey } from "@yarvo/permissions";
import {
  Breadcrumbs,
  CommandPalette,
  Drawer,
  YarvoLogo,
  cn,
  type BreadcrumbItem,
  type CommandItem,
} from "@yarvo/ui";

interface MembershipSummary {
  tenantId: string;
  name: string;
  slug: string;
  roles: string[];
}

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  requiredPermission?: PermissionKey;
}

const NAV_GROUPS: Array<{ label: string; items: readonly NavItem[] }> = [
  {
    label: "Operations",
    items: [
      { href: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/app/appointments", label: "Appointments", icon: Calendar, requiredPermission: "appointment.read" },
      { href: "/app/queue", label: "Live Queue", icon: Ticket, requiredPermission: "appointment.read" },
      { href: "/app/patients", label: "Patients", icon: Users, requiredPermission: "patient.read" },
    ],
  },
  {
    label: "Clinical",
    items: [
      { href: "/app/consultations", label: "Consultations", icon: Stethoscope, requiredPermission: "consultation.read" },
    ],
  },
  {
    label: "Clinic Setup",
    items: [
      { href: "/app/doctors", label: "Doctors & Schedules", icon: BriefcaseMedical, requiredPermission: "clinic.settings.read" },
      { href: "/app/services", label: "Services & Pricing", icon: ClipboardList, requiredPermission: "clinic.settings.read" },
      { href: "/app/staff", label: "Staff & Roles", icon: UserCog, requiredPermission: "staff.read" },
      { href: "/app/onboarding", label: "Setup Wizard", icon: Settings, requiredPermission: "clinic.settings.read" },
      { href: "/app/settings", label: "Settings", icon: Settings, requiredPermission: "clinic.settings.read" },
    ],
  },
];

const ROUTE_LABELS: Record<string, string> = {
  app: "Clinic",
  dashboard: "Dashboard",
  appointments: "Appointments",
  queue: "Live Queue",
  patients: "Patients",
  consultations: "Consultations",
  doctors: "Doctors & Schedules",
  services: "Services & Pricing",
  staff: "Staff & Roles",
  onboarding: "Setup Wizard",
  settings: "Settings",
  "create-clinic": "Create Clinic",
};

function buildBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length <= 1) {
    return [{ label: "Dashboard", href: "/app/dashboard" }];
  }
  const crumbs: BreadcrumbItem[] = [{ label: "Dashboard", href: "/app/dashboard" }];
  const section = segments[1];
  if (section && section !== "dashboard") {
    const label = ROUTE_LABELS[section] ?? section;
    crumbs.push({ label, href: `/app/${section}` });
  }
  if (segments[2]) {
    crumbs.push({ label: segments[2] === "new" ? "New" : "Profile" });
  }
  return crumbs;
}

export function ClinicAppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [memberships, setMemberships] = React.useState<MembershipSummary[]>([]);
  const [activeTenantId, setActiveTenantId] = React.useState<string>("");
  const [permissions, setPermissions] = React.useState<PermissionKey[] | null>(null);

  React.useEffect(() => {
    async function loadSessionMeta() {
      try {
        const res = await fetch("/api/v1/auth/memberships");
        const json = (await res.json()) as {
          data?: {
            memberships: MembershipSummary[];
            activeTenantId: string | null;
            permissions: PermissionKey[];
          };
        };
        if (json.data) {
          setMemberships(json.data.memberships);
          setActiveTenantId(json.data.activeTenantId ?? "");
          setPermissions(json.data.permissions);
        }
      } catch {
        // Leave permissions null on transient failure so navigation remains usable
      }
    }
    void loadSessionMeta();
  }, [pathname]);

  // Full-screen focused flow for create-clinic
  if (pathname === "/app/create-clinic") {
    return <>{children}</>;
  }

  const breadcrumbs = buildBreadcrumbs(pathname);

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        !item.requiredPermission ||
        permissions === null ||
        permissions.includes(item.requiredPermission),
    ),
  })).filter((g) => g.items.length > 0);

  const commandItems: CommandItem[] = visibleGroups.flatMap((g) =>
    g.items.map((item) => ({
      id: item.href,
      label: item.label,
      group: g.label,
      onSelect: () => router.push(item.href),
    })),
  );

  async function handleSwitchTenant(tenantId: string) {
    setActiveTenantId(tenantId);
    await fetch("/api/v1/auth/switch-tenant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId }),
    });
    window.location.reload();
  }

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const renderClinicSwitcher = () =>
    memberships.length > 0 ? (
      <div className="px-1">
        <label htmlFor="clinic-switcher" className="sr-only">
          Active Clinic
        </label>
        <select
          id="clinic-switcher"
          value={activeTenantId}
          onChange={(e) => void handleSwitchTenant(e.target.value)}
          className="h-9 w-full rounded-[8px] border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 text-xs font-semibold text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#315CFF]"
        >
          {memberships.map((m) => (
            <option key={m.tenantId} value={m.tenantId}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
    ) : null;

  const renderNavLinks = (onNavigate?: () => void) => (
    <div className="space-y-6">
      {visibleGroups.map((group) => (
        <div key={group.label}>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
            {group.label}
          </p>
          <ul className="mt-2 space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    {...(onNavigate ? { onClick: onNavigate } : {})}
                    className={cn(
                      "flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-[#EEF2FF] text-[#315CFF]"
                        : "text-[#172033] hover:bg-[#F7F8FA]",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] pb-16 lg:pb-0">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-[#E4E7EC] bg-white p-4 lg:flex">
        <div className="space-y-5">
          <Link href="/app/dashboard" className="block px-2 py-1">
            <YarvoLogo showSubtitle />
          </Link>
          {renderClinicSwitcher()}
          <nav aria-label="Clinic sidebar">{renderNavLinks()}</nav>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm font-medium text-[#667085] transition-colors hover:bg-[#F7F8FA] hover:text-[#B42318]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E4E7EC] bg-white/90 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setDrawerOpen(true)}
              className="rounded-[8px] p-2 text-[#172033] hover:bg-[#F7F8FA] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Breadcrumbs
              items={breadcrumbs}
              renderLink={(item, cls) => (
                <Link href={item.href ?? "/app/dashboard"} className={cls}>
                  {item.label}
                </Link>
              )}
            />
          </div>

          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="flex items-center gap-2 rounded-[8px] border border-[#E4E7EC] bg-[#F7F8FA] px-3 py-1.5 text-xs text-[#667085] transition-colors hover:border-[#315CFF]/50 hover:text-[#172033]"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Quick jump</span>
            <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#667085] shadow-sm">
              Ctrl+K
            </kbd>
          </button>
        </header>

        <div className="flex-1 px-4 py-6 lg:px-8">{children}</div>
      </div>

      {/* Mobile Drawer */}
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} side="left" title="YARVO Clinic">
        <div className="flex h-full flex-col justify-between space-y-4">
          <div className="space-y-4">
            {renderClinicSwitcher()}
            {renderNavLinks(() => setDrawerOpen(false))}
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="mt-6 flex items-center gap-2 rounded-[8px] px-3 py-2 text-sm font-medium text-[#B42318] hover:bg-[#FEE4E2]/40"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </Drawer>

      {/* Mobile Sticky Bottom Quick Bar */}
      <nav
        aria-label="Mobile quick actions"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#E4E7EC] bg-white py-2 lg:hidden"
      >
        {[
          { href: "/app/dashboard", label: "Home", icon: LayoutDashboard },
          { href: "/app/appointments", label: "Schedule", icon: Calendar },
          { href: "/app/queue", label: "Queue", icon: Ticket },
          { href: "/app/patients", label: "Patients", icon: Users },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex flex-col items-center gap-0.5 text-[11px] font-medium",
                active ? "text-[#315CFF]" : "text-[#667085]",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette items={commandItems} open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  );
}
