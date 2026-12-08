"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, Toast } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

export default function NewPatientPage() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [dateOfBirth, setDateOfBirth] = React.useState("");
  const [addressLine1, setAddressLine1] = React.useState("");
  const [city, setCity] = React.useState("");
  const [pincode, setPincode] = React.useState("");
  const [consentTreatment, setConsentTreatment] = React.useState(true);
  const [consentReminders, setConsentReminders] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ id: string }>("/api/v1/patients", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          phone,
          email: email || undefined,
          dateOfBirth: dateOfBirth || undefined,
          addressLine1,
          city,
          pincode,
          consentTreatment,
          consentReminders,
        }),
      });
      if (res.error || !res.data) {
        setError(res.error?.message ?? "Unable to register patient.");
        return;
      }
      router.push(`/app/patients/${res.data.id}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">Register New Patient</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Contact details are encrypted at rest; DPDP Act 2023 consent is recorded on creation.
          </p>
        </div>
        <Link href="/app/patients">
          <Button variant="outline" size="sm">Cancel</Button>
        </Link>
      </header>

      {error && <Toast variant="error" title="Registration failed" description={error} />}

      <form onSubmit={handleSubmit} className="grid gap-4 rounded-[12px] border border-[#E4E7EC] bg-white p-6 md:grid-cols-2">
        <Input
          label="Full name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Aarav Mehta"
        />
        <Input
          label="10-digit mobile"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="9876543210"
        />
        <Input
          label="Email (optional)"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Date of birth (optional)"
          type="date"
          value={dateOfBirth}
          onChange={(e) => setDateOfBirth(e.target.value)}
        />
        <Input
          label="Address"
          value={addressLine1}
          onChange={(e) => setAddressLine1(e.target.value)}
        />
        <Input
          label="City"
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
        <Input
          label="Pincode"
          value={pincode}
          onChange={(e) => setPincode(e.target.value)}
        />

        <div className="space-y-2 pt-2 md:col-span-2">
          <label className="flex items-center gap-2 text-sm text-[#172033]">
            <input
              type="checkbox"
              required
              checked={consentTreatment}
              onChange={(e) => setConsentTreatment(e.target.checked)}
            />
            Patient consents to clinic registration and appointment management (DPDP Act 2023)
          </label>
          <label className="flex items-center gap-2 text-sm text-[#667085]">
            <input
              type="checkbox"
              checked={consentReminders}
              onChange={(e) => setConsentReminders(e.target.checked)}
            />
            Patient consents to appointment reminders via email/SMS
          </label>
        </div>

        <div className="pt-2 md:col-span-2">
          <Button type="submit" loading={loading}>Register Patient</Button>
        </div>
      </form>
    </div>
  );
}
