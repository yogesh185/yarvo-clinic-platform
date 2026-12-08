"use client";

import * as React from "react";
import Link from "next/link";
import { Button, StatusBadge, Tabs } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface SubscriptionPayload {
  subscription: {
    status: string;
    billing_cycle: string;
    subscription_plans: { key: string; name: string } | null;
  } | null;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  amount_paise: number;
  status: string;
  issued_at: string;
}

export default function ClinicSettingsPage() {
  const [sub, setSub] = React.useState<SubscriptionPayload["subscription"]>(null);
  const [invoices, setInvoices] = React.useState<InvoiceRow[]>([]);

  React.useEffect(() => {
    async function load() {
      const [sRes, iRes] = await Promise.all([
        apiFetch<SubscriptionPayload>("/api/v1/subscriptions/current"),
        apiFetch<{ invoices: InvoiceRow[] }>("/api/v1/subscriptions/invoices"),
      ]);
      if (sRes.data) setSub(sRes.data.subscription);
      if (iRes.data) setInvoices(iRes.data.invoices);
    }
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#172033]">Clinic Settings</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Manage clinic configuration, branding, subscription plan, and security.
        </p>
      </header>

      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
        <Tabs
          items={[
            {
              id: "general",
              label: "Clinic & Branding",
              content: (
                <div className="space-y-3 text-sm text-[#667085]">
                  <p>
                    Update your clinic address, WCAG 4.5:1 brand color, services, and working hours
                    using the setup wizard.
                  </p>
                  <Link href="/app/onboarding">
                    <Button size="sm">Open Clinic Setup Wizard</Button>
                  </Link>
                </div>
              ),
            },
            {
              id: "subscription",
              label: "Subscription & Invoices",
              content: (
                <div className="space-y-4 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-[#172033]">
                      Plan: {sub?.subscription_plans?.name ?? "Starter (Trial)"}
                    </span>
                    <StatusBadge label={sub?.status ?? "trialing"} variant="info" />
                  </div>
                  {invoices.length === 0 ? (
                    <p className="text-[#667085]">No platform invoices issued yet.</p>
                  ) : (
                    <ul className="divide-y divide-[#E4E7EC] rounded-[8px] border border-[#E4E7EC]">
                      {invoices.map((inv) => (
                        <li key={inv.id} className="flex justify-between px-4 py-2.5">
                          <span className="font-mono">{inv.invoice_number}</span>
                          <span>₹{(inv.amount_paise / 100).toFixed(0)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ),
            },
            {
              id: "security",
              label: "Security & MFA",
              content: (
                <div className="space-y-2 text-sm text-[#667085]">
                  <p>
                    HTTP-only cookie sessions are enforced. Owners and Admins should enroll MFA in
                    production.
                  </p>
                </div>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
