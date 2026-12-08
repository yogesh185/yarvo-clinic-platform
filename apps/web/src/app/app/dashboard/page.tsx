"use client";

import * as React from "react";
import Link from "next/link";
import { Calendar, ExternalLink, Ticket, UserPlus, Users } from "lucide-react";
import { Button, EmptyState, ErrorState, Skeleton, StatusBadge } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface CurrentTenantResponse {
  tenant: {
    id: string;
    name: string;
    slug: string;
    specialty: string | null;
    status: string;
    timezone: string;
  };
  roles: string[];
}

interface AppointmentSummary {
  id: string;
  booking_reference: string;
  starts_at: string;
  status: string;
  patients: { full_name: string } | null;
  doctors: { full_name: string } | null;
}

export default function ClinicDashboardPage() {
  const [data, setData] = React.useState<CurrentTenantResponse | null>(null);
  const [appointments, setAppointments] = React.useState<AppointmentSummary[]>([]);
  const [noTenant, setNoTenant] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    setNoTenant(false);
    try {
      const res = await apiFetch<CurrentTenantResponse>("/api/v1/tenants/current");
      if (res.error?.code === "NO_ACTIVE_TENANT") {
        setNoTenant(true);
        return;
      }
      if (res.error || !res.data) {
        setError(res.error?.message ?? "Unable to load clinic context.");
        return;
      }
      setData(res.data);

      const apptRes = await apiFetch<{ appointments: AppointmentSummary[] }>("/api/v1/appointments");
      if (apptRes.data) {
        setAppointments(apptRes.data.appointments);
      }
    } catch {
      setError("Network error while loading clinic dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 md:grid-cols-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (noTenant) {
    return (
      <EmptyState
        title="Create your first clinic"
        description="You are signed in, but you haven't created or joined a clinic yet."
        action={
          <Link href="/app/create-clinic">
            <Button>Create Clinic Workspace</Button>
          </Link>
        }
      />
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Clinic access required"
        description={error ?? "Sign in to access your clinic."}
        onRetry={loadDashboard}
      />
    );
  }

  const bookedCount = appointments.filter((a) => a.status === "confirmed" || a.status === "requested").length;
  const waitingCount = appointments.filter((a) => a.status === "checked_in").length;
  const completedCount = appointments.filter((a) => a.status === "completed").length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-[#172033]">{data.tenant.name}</h1>
            <StatusBadge label={data.tenant.status} variant="success" />
          </div>
          <p className="mt-1 text-sm text-[#667085]">
            {data.tenant.timezone} · Role: {data.roles.join(", ")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link href={`/c/${data.tenant.slug}`}>
            <Button variant="outline" size="sm">
              Public Website
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Link href="/app/queue">
            <Button size="sm">
              <Ticket className="h-4 w-4" />
              Open Live Queue
            </Button>
          </Link>
        </div>
      </header>

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Booked", value: bookedCount, icon: Calendar, tone: "text-[#315CFF]" },
          { label: "Waiting / Checked In", value: waitingCount, icon: Ticket, tone: "text-[#B45309]" },
          { label: "Completed", value: completedCount, icon: Users, tone: "text-[#15803D]" },
          { label: "Total Today", value: appointments.length, icon: UserPlus, tone: "text-[#172033]" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-[12px] border border-[#E4E7EC] bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#667085]">{kpi.label}</p>
                <Icon className={`h-4 w-4 ${kpi.tone}`} aria-hidden="true" />
              </div>
              <p className="mt-2 text-3xl font-bold text-[#172033]">{kpi.value}</p>
            </div>
          );
        })}
      </section>

      {/* Quick Actions */}
      <section className="flex flex-wrap gap-3 rounded-[12px] border border-[#E4E7EC] bg-white p-4">
        <Link href="/app/appointments">
          <Button variant="secondary" size="sm">View Schedule</Button>
        </Link>
        <Link href="/app/patients">
          <Button variant="outline" size="sm">Find Patient</Button>
        </Link>
        <Link href="/app/staff">
          <Button variant="outline" size="sm">Invite Staff</Button>
        </Link>
        <Link href="/app/onboarding">
          <Button variant="outline" size="sm">Clinic Setup Wizard</Button>
        </Link>
      </section>

      {/* Today's Schedule Snapshot */}
      <section className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#172033]">Upcoming Schedule</h2>
          <Link href="/app/appointments" className="text-xs font-medium text-[#315CFF] hover:underline">
            View all
          </Link>
        </div>

        {appointments.length === 0 ? (
          <EmptyState
            title="No appointments yet"
            description="Share your public booking link or schedule a walk-in patient from Appointments."
          />
        ) : (
          <ul className="divide-y divide-[#E4E7EC]">
            {appointments.slice(0, 6).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-medium text-[#172033]">
                    {a.patients?.full_name ?? "Patient"}{" "}
                    <span className="font-mono text-xs text-[#667085]">({a.booking_reference})</span>
                  </p>
                  <p className="text-xs text-[#667085]">
                    {new Date(a.starts_at).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Asia/Kolkata",
                    })}{" "}
                    · {a.doctors?.full_name ?? "Doctor"}
                  </p>
                </div>
                <StatusBadge label={a.status} variant={a.status === "completed" ? "success" : "info"} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
