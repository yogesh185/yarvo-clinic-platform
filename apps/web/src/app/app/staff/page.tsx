"use client";

import * as React from "react";
import { Button, DataTable, Input, Select, StatusBadge, Toast, type DataTableColumn } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface MemberRow {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  membership_roles: Array<{ roles: { key: string; name: string } | null }>;
}

const COLUMNS: DataTableColumn<MemberRow>[] = [
  { key: "user", header: "User ID", render: (r) => <span className="font-mono text-xs">{r.user_id}</span> },
  {
    key: "roles",
    header: "Roles",
    render: (r) =>
      r.membership_roles
        .map((mr) => mr.roles?.name)
        .filter(Boolean)
        .join(", ") || "—",
  },
  {
    key: "status",
    header: "Status",
    render: (r) => (
      <StatusBadge
        label={r.status}
        variant={r.status === "active" ? "success" : "warning"}
      />
    ),
  },
];

export default function StaffManagementPage() {
  const [members, setMembers] = React.useState<MemberRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState("receptionist");
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [submitting, setSubmitting] = React.useState(false);

  const loadMembers = React.useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ members: MemberRow[] }>("/api/v1/tenants/current/members");
    if (res.data) setMembers(res.data.members);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ invitationId: string; expiresAt: string }>(
        "/api/v1/tenants/current/invitations",
        {
          method: "POST",
          body: JSON.stringify({ email, role }),
        },
      );
      if (res.error) {
        setFeedback({ type: "error", text: res.error.message });
        return;
      }
      setEmail("");
      setFeedback({ type: "success", text: "Staff invitation created (valid for 72 hours)." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-6 py-10">
      <header>
        <h1 className="text-2xl font-bold text-[#172033]">Staff & Invitations</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Invite doctors, receptionists, billing staff, or assistants to your clinic.
        </p>
      </header>

      {feedback && (
        <Toast
          variant={feedback.type}
          title={feedback.type === "success" ? "Invitation sent" : "Invitation failed"}
          description={feedback.text}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <form
        onSubmit={handleInvite}
        className="grid gap-4 rounded-[12px] border border-[#E4E7EC] bg-white p-6 md:grid-cols-3 md:items-end"
      >
        <Input
          label="Staff email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="reception@clinic.in"
        />
        <Select
          label="Clinic role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          options={[
            { value: "doctor", label: "Doctor" },
            { value: "receptionist", label: "Receptionist" },
            { value: "billing", label: "Billing Staff" },
            { value: "assistant", label: "Nurse / Assistant" },
            { value: "admin", label: "Clinic Admin" },
          ]}
        />
        <Button type="submit" loading={submitting}>
          Send Invitation
        </Button>
      </form>

      <DataTable
        columns={COLUMNS}
        data={members}
        keyExtractor={(r) => r.id}
        loading={loading}
        emptyTitle="No staff members yet"
        emptyDescription="Invite your first staff member using the form above."
      />
    </main>
  );
}
