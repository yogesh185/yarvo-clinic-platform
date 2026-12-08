"use client";

import * as React from "react";
import Link from "next/link";
import { Button, ErrorState, Skeleton, StatusBadge } from "@yarvo/ui";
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

export default function ClinicDashboardPage() {
  const [data, setData] = React.useState<CurrentTenantResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadTenant = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<CurrentTenantResponse>("/api/v1/tenants/current");
      if (res.error || !res.data) {
        setError(res.error?.message ?? "Unable to load clinic context.");
        return;
      }
      setData(res.data);
    } catch {
      setError("Network error while loading clinic dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadTenant();
  }, [loadTenant]);

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl space-y-4 px-6 py-10">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32 w-full" />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10">
        <ErrorState
          title="Clinic access required"
          description={error ?? "Sign in to access your clinic."}
          onRetry={loadTenant}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] pb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#172033]">{data.tenant.name}</h1>
            <StatusBadge label={data.tenant.status} variant="success" />
          </div>
          <p className="mt-1 text-sm text-[#667085]">
            Slug: <span className="font-mono">{data.tenant.slug}</span> · Timezone:{" "}
            {data.tenant.timezone} · Roles: {data.roles.join(", ")}
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/app/staff">
            <Button variant="outline">Manage Staff</Button>
          </Link>
        </div>
      </header>

      <section className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
        <h2 className="text-lg font-semibold text-[#172033]">M1 Identity & Tenancy Active</h2>
        <p className="mt-1 text-sm text-[#667085]">
          Your active clinic context is resolved server-side from your verified membership.
        </p>
      </section>
    </main>
  );
}
