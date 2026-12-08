"use client";

import * as React from "react";
import {
  Button,
  DataTable,
  Dialog,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Pagination,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
  Toast,
  type DataTableColumn,
} from "@yarvo/ui";

interface SampleAppointment {
  id: string;
  reference: string;
  patient: string;
  doctor: string;
  status: "Confirmed" | "Checked In" | "Completed";
}

const SAMPLE_ROWS: SampleAppointment[] = [
  { id: "1", reference: "APT-1041", patient: "Aarav Mehta", doctor: "Dr. Sharma", status: "Confirmed" },
  { id: "2", reference: "APT-1042", patient: "Priya Nair", doctor: "Dr. Sharma", status: "Checked In" },
  { id: "3", reference: "APT-1043", patient: "Rohan Verma", doctor: "Dr. Kulkarni", status: "Completed" },
];

const COLUMNS: DataTableColumn<SampleAppointment>[] = [
  { key: "ref", header: "Reference", render: (r) => <span className="font-medium">{r.reference}</span> },
  { key: "patient", header: "Patient", render: (r) => r.patient },
  { key: "doctor", header: "Doctor", render: (r) => r.doctor },
  {
    key: "status",
    header: "Status",
    render: (r) => (
      <StatusBadge
        label={r.status}
        variant={
          r.status === "Completed" ? "success" : r.status === "Checked In" ? "info" : "warning"
        }
      />
    ),
  },
];

export default function UiShowcasePage() {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [showToast, setShowToast] = React.useState(true);

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
      <header className="border-b border-[#E4E7EC] pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
          @yarvo/ui Design System
        </p>
        <h1 className="mt-1 text-3xl font-bold text-[#172033]">Component Kit Showcase</h1>
        <p className="mt-1 text-sm text-[#667085]">
          WCAG 2.2 AA baseline tokens, form controls, overlays, tables, and operational states.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-[#172033]">Buttons & Status Badges</h2>
        <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-[#E4E7EC] bg-white p-6">
          <Button variant="primary">Primary Action</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Cancel Appointment</Button>
          <Button loading>Saving</Button>
          <StatusBadge label="Confirmed" variant="info" />
          <StatusBadge label="Completed" variant="success" />
          <StatusBadge label="Waiting" variant="warning" />
          <StatusBadge label="Cancelled" variant="error" />
          <StatusBadge label="Draft" variant="neutral" />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-[#172033]">Form Inputs</h2>
        <div className="grid gap-4 rounded-[12px] border border-[#E4E7EC] bg-white p-6 md:grid-cols-3">
          <Input label="Patient Name" placeholder="e.g. Aarav Mehta" required />
          <Input
            label="Phone Number"
            placeholder="+91 98765 43210"
            error="Enter a valid 10-digit mobile number"
          />
          <Select
            label="Specialty"
            defaultValue="dental"
            options={[
              { value: "dental", label: "Dental Clinic" },
              { value: "gp", label: "General Physician" },
              { value: "physio", label: "Physiotherapy" },
            ]}
          />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-[#172033]">Tabs, DataTable & Pagination</h2>
        <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
          <Tabs
            items={[
              {
                id: "schedule",
                label: "Today's Schedule",
                content: (
                  <div className="space-y-4">
                    <DataTable
                      columns={COLUMNS}
                      data={SAMPLE_ROWS}
                      keyExtractor={(r) => r.id}
                    />
                    <Pagination page={page} totalPages={4} onPageChange={setPage} />
                  </div>
                ),
              },
              {
                id: "empty",
                label: "Empty State",
                content: (
                  <EmptyState
                    title="No walk-in patients waiting"
                    description="New check-ins will appear here automatically."
                    action={<Button size="sm">Check In Patient</Button>}
                  />
                ),
              },
              {
                id: "loading",
                label: "Loading & Error",
                content: (
                  <div className="space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <ErrorState
                      description="Unable to load clinic schedule. Check your connection."
                      onRetry={() => undefined}
                    />
                  </div>
                ),
              },
            ]}
          />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-[#172033]">Overlays & Toasts</h2>
        <div className="flex flex-wrap gap-3 rounded-[12px] border border-[#E4E7EC] bg-white p-6">
          <Button onClick={() => setDialogOpen(true)}>Open Dialog</Button>
          <Button variant="outline" onClick={() => setDrawerOpen(true)}>
            Open Drawer
          </Button>
          <Button variant="secondary" onClick={() => setShowToast(true)}>
            Show Toast
          </Button>
        </div>
        {showToast && (
          <Toast
            variant="success"
            title="Appointment confirmed"
            description="Token #12 assigned for 10:30 AM IST."
            onDismiss={() => setShowToast(false)}
          />
        )}
      </section>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Confirm Check-In"
        description="Assign the next queue token to this patient."
        footer={
          <>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setDialogOpen(false)}>Assign Token</Button>
          </>
        }
      >
        <p className="text-sm text-[#667085]">
          Checking in will notify the doctor&apos;s queue board without exposing patient details publicly.
        </p>
      </Dialog>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Clinic Navigation"
      >
        <p className="text-sm text-[#667085]">
          Responsive drawer for mobile and tablet staff workflows.
        </p>
      </Drawer>
    </main>
  );
}
