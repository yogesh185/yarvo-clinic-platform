"use client";

import * as React from "react";
import Link from "next/link";
import { Button, DataTable, Input, StatusBadge, type DataTableColumn } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface PatientRow {
  id: string;
  patientNumber: string;
  fullName: string;
  status: string;
  createdAt: string;
}

const COLUMNS: DataTableColumn<PatientRow>[] = [
  {
    key: "number",
    header: "Patient #",
    render: (r) => <span className="font-mono text-xs font-semibold">{r.patientNumber}</span>,
  },
  {
    key: "name",
    header: "Full Name",
    render: (r) => (
      <Link href={`/app/patients/${r.id}`} className="font-medium text-[#315CFF] hover:underline">
        {r.fullName}
      </Link>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (r) => <StatusBadge label={r.status} variant="success" />,
  },
];

export default function PatientsListPage() {
  const [patients, setPatients] = React.useState<PatientRow[]>([]);
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);

  const search = React.useCallback(async (q: string) => {
    setLoading(true);
    const res = await apiFetch<{ patients: PatientRow[] }>(
      `/api/v1/patients?q=${encodeURIComponent(q)}`,
    );
    setPatients(res.data?.patients ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void search("");
  }, [search]);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Patients</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Search by patient name or exact 10-digit mobile number.
          </p>
        </div>
        <Link href="/app/appointments">
          <Button variant="outline">Back to Appointments</Button>
        </Link>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void search(query);
        }}
        className="flex gap-3"
      >
        <div className="flex-1">
          <Input
            aria-label="Search patients"
            placeholder="Search by name or 10-digit phone..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button type="submit">Search</Button>
      </form>

      <DataTable
        columns={COLUMNS}
        data={patients}
        keyExtractor={(r) => r.id}
        loading={loading}
        emptyTitle="No matching patients"
        emptyDescription="Try another name or 10-digit mobile number."
      />
    </main>
  );
}
