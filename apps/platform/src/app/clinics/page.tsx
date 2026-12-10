"use client";

import * as React from "react";
import Link from "next/link";
import { Button, EmptyState, Skeleton, StatusBadge, Toast } from "@yarvo/ui";

interface ClinicTenantRow {
  id: string;
  name: string;
  slug: string;
  specialty: string | null;
  status: string;
  created_at: string;
}

export default function PlatformClinicsPage() {
  const [clinics, setClinics] = React.useState<ClinicTenantRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await fetch("/api/v1/platform/clinics");
    const json = (await res.json()) as {
      data?: { clinics: ClinicTenantRow[] };
      error?: { message: string } | null;
    };
    if (json.data) {
      setClinics(json.data.clinics);
    } else if (json.error) {
      setErrorMsg(json.error.message);
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function handleToggleStatus(clinic: ClinicTenantRow) {
    const nextStatus = clinic.status === "suspended" ? "active" : "suspended";
    const reason = window.prompt(
      `Enter audit reason to mark ${clinic.name} as ${nextStatus} (min 5 characters):`,
    );
    if (!reason) return;

    const res = await fetch(`/api/v1/platform/clinics/${clinic.id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, reason }),
    });
    const json = (await res.json()) as { error?: { message: string } | null };
    if (!res.ok || json.error) {
      setToast({ type: "error", text: json.error?.message ?? "Action failed." });
      return;
    }
    setToast({ type: "success", text: `${clinic.name} updated to ${nextStatus}.` });
    await load();
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <header className="flex items-center justify-between border-b border-[#E4E7EC] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Clinic Tenants</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Metadata-only view. Suspend and restore actions require a logged reason.
          </p>
        </div>
        <Link href="/" className="text-sm font-medium text-[#315CFF] hover:underline">
          Back to Overview
        </Link>
      </header>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Updated" : "Blocked"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : errorMsg ? (
        <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6 text-sm text-[#667085]">
          <StatusBadge label="MFA + Platform Operator Required" variant="info" className="mb-3" />
          <p>{errorMsg}</p>
        </div>
      ) : clinics.length === 0 ? (
        <EmptyState
          title="No clinic tenants yet"
          description="Registered clinics will appear here with metadata-only status controls."
        />
      ) : (
        <div className="overflow-hidden rounded-[12px] border border-[#E4E7EC] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-xs font-semibold uppercase text-[#667085]">
              <tr>
                <th className="px-4 py-3">Clinic</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Specialty</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {clinics.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium text-[#172033]">{c.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#667085]">{c.slug}</td>
                  <td className="px-4 py-3 text-xs text-[#667085]">{c.specialty ?? "general"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={c.status}
                      variant={
                        c.status === "active"
                          ? "success"
                          : c.status === "suspended"
                            ? "error"
                            : "warning"
                      }
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant={c.status === "suspended" ? "secondary" : "ghost"}
                      onClick={() => void handleToggleStatus(c)}
                    >
                      {c.status === "suspended" ? "Restore" : "Suspend"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
