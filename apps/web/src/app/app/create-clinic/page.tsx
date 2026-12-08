"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Toast, cn } from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

const SPECIALTIES = [
  { id: "dental", title: "Dental Clinic", desc: "Consultations, scaling, root canal & dental care" },
  { id: "general_physician", title: "General Physician", desc: "OPD visits, follow-ups & preventive health" },
  { id: "physiotherapy", title: "Physiotherapy", desc: "Assessments, manual therapy & rehab" },
] as const;

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63);
}

export default function CreateClinicPage() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [slugEdited, setSlugEdited] = React.useState(false);
  const [specialty, setSpecialty] = React.useState<"dental" | "general_physician" | "physiotherapy">("dental");
  const [branchName, setBranchName] = React.useState("Main Branch");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function handleNameChange(val: string) {
    setName(val);
    if (!slugEdited) {
      setSlug(toSlug(val));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ tenantId: string; slug: string }>("/api/v1/tenants", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug,
          specialty,
          primaryBranchName: branchName,
        }),
      });
      if (res.error || !res.data) {
        setError(res.error?.message ?? "Unable to create clinic.");
        return;
      }
      router.push("/app/onboarding");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-12">
      <div className="rounded-[16px] border border-[#E4E7EC] bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
          Step 1 of 2 · Create Clinic
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#172033]">Set up your clinic workspace</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Claim your clinic website URL and choose your primary specialty.
        </p>

        {error && (
          <div className="mt-4">
            <Toast variant="error" title="Could not create clinic" description={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <Input
            label="Clinic name"
            required
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Sharma Dental Studio"
          />

          <Input
            label="Clinic website address"
            required
            value={slug}
            onChange={(e) => {
              setSlugEdited(true);
              setSlug(e.target.value.toLowerCase());
            }}
            helperText={`Your public website: https://${slug || "your-clinic"}.yarvohealth.in`}
            placeholder="sharma-dental"
          />

          <div>
            <p className="mb-2 text-sm font-medium text-[#172033]">Specialty</p>
            <div className="grid gap-3 md:grid-cols-3">
              {SPECIALTIES.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSpecialty(sp.id)}
                  className={cn(
                    "rounded-[10px] border p-3.5 text-left transition-all",
                    specialty === sp.id
                      ? "border-[#315CFF] bg-[#EEF2FF]/60 ring-1 ring-[#315CFF]"
                      : "border-[#E4E7EC] bg-white hover:border-[#315CFF]/40",
                  )}
                >
                  <p className="text-sm font-semibold text-[#172033]">{sp.title}</p>
                  <p className="mt-1 text-xs text-[#667085]">{sp.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Primary branch name"
            required
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
          />

          <Button type="submit" loading={loading} className="w-full" size="lg">
            Create Clinic &amp; Continue Setup
          </Button>
        </form>
      </div>
    </main>
  );
}
