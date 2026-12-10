"use client";

import * as React from "react";
import { Copy } from "lucide-react";
import { Button, DataTable, Input, Select, StatusBadge, Toast, type DataTableColumn } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface MemberRow {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  membership_roles: Array<{ roles: { key: string; name: string } | null }>;
}

interface PendingInviteRow {
  id: string;
  email: string;
  expires_at: string;
  roles: { name: string } | Array<{ name: string }> | null;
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
  const [pendingInvites, setPendingInvites] = React.useState<PendingInviteRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState("receptionist");
  const [inviteUrl, setInviteUrl] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [submitting, setSubmitting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    const [mRes, iRes] = await Promise.all([
      apiFetch<{ members: MemberRow[] }>("/api/v1/tenants/current/members"),
      apiFetch<{ invitations: PendingInviteRow[] }>("/api/v1/tenants/current/invitations"),
    ]);
    if (mRes.data) setMembers(mRes.data.members);
    if (iRes.data) setPendingInvites(iRes.data.invitations);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setInviteUrl(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ invitationId: string; expiresAt: string; invitePath: string }>(
        "/api/v1/tenants/current/invitations",
        {
          method: "POST",
          body: JSON.stringify({ email, role }),
        },
      );
      if (res.error || !res.data) {
        setFeedback({ type: "error", text: res.error?.message ?? "Failed to send invite." });
        return;
      }
      setEmail("");
      setInviteUrl(`${window.location.origin}${res.data.invitePath}`);
      setFeedback({ type: "success", text: "Invitation created (valid for 72 hours)." });
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-[#172033]">Staff &amp; Invitations</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Invite doctors, receptionists, billing staff, or assistants to your clinic.
        </p>
      </header>

      {feedback && (
        <Toast
          variant={feedback.type}
          title={feedback.type === "success" ? "Invitation ready" : "Invitation failed"}
          description={feedback.text}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {inviteUrl && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#C7D2FE] bg-[#EEF2FF] p-4 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[#172033]">Shareable Invite Link (Single-Use, 72h)</p>
            <p className="truncate font-mono text-xs text-[#315CFF]">{inviteUrl}</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void navigator.clipboard.writeText(inviteUrl)}
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </Button>
        </div>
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
          Generate Invitation
        </Button>
      </form>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#172033]">Active Clinic Team</h2>
        <DataTable
          columns={COLUMNS}
          data={members}
          keyExtractor={(r) => r.id}
          loading={loading}
          emptyTitle="No staff members yet"
          emptyDescription="Invite your first staff member using the form above."
        />
      </section>

      {pendingInvites.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[#172033]">Pending Invitations</h2>
          <div className="divide-y divide-[#E4E7EC] rounded-[12px] border border-[#E4E7EC] bg-white">
            {pendingInvites.map((inv) => {
              const roleObj = Array.isArray(inv.roles) ? inv.roles[0] : inv.roles;
              return (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-[#172033]">{inv.email}</p>
                    <p className="text-xs text-[#667085]">
                      Role: {roleObj?.name ?? "Staff"} · Expires{" "}
                      {new Date(inv.expires_at).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <StatusBadge label="Pending" variant="warning" />
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
