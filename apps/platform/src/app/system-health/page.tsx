"use client";

import * as React from "react";
import Link from "next/link";
import { Skeleton, StatusBadge } from "@yarvo/ui";

interface HealthPayload {
  status: string;
  service: string;
  region: string;
  databaseConnected: boolean;
  mfaRequired: boolean;
}

export default function PlatformHealthPage() {
  const [health, setHealth] = React.useState<HealthPayload | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/v1/platform/health");
        const json = (await res.json()) as { data?: HealthPayload };
        if (json.data) setHealth(json.data);
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <header className="flex items-center justify-between border-b border-[#E4E7EC] pb-5">
        <h1 className="text-2xl font-bold text-[#172033]">System Health</h1>
        <Link href="/" className="text-sm font-medium text-[#315CFF] hover:underline">
          Back to Overview
        </Link>
      </header>
      {loading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <p className="text-xs text-[#667085]">Database Region</p>
            <p className="mt-1 font-semibold text-[#172033]">
              {health?.region ?? "ap-south-1"} (Mumbai)
            </p>
            <StatusBadge
              label={health?.databaseConnected ? "Connected" : "Degraded"}
              variant={health?.databaseConnected ? "success" : "warning"}
              className="mt-2"
            />
          </div>
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <p className="text-xs text-[#667085]">Platform Admin API</p>
            <p className="mt-1 font-semibold text-[#172033]">{health?.service ?? "yarvo-platform-admin"}</p>
            <StatusBadge label="Healthy" variant="success" className="mt-2" />
          </div>
          <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
            <p className="text-xs text-[#667085]">Operator Security</p>
            <p className="mt-1 font-semibold text-[#172033]">MFA Enforcement</p>
            <StatusBadge
              label={health?.mfaRequired ? "aal2 Required" : "Disabled"}
              variant="info"
              className="mt-2"
            />
          </div>
        </div>
      )}
    </main>
  );
}
