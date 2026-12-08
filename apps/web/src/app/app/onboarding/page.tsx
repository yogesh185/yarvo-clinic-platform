"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  ErrorState,
  Input,
  Skeleton,
  StatusBadge,
  Tabs,
  Toast,
} from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";
import { isAccessibleOnWhite, type SpecialtyPresetService } from "@yarvo/validation";

interface OnboardingPayload {
  tenant: { id: string; name: string; slug: string; specialty: string | null };
  primaryBranch: { id: string; name: string } | null;
  profile: {
    display_name: string;
    phone: string;
    email: string;
    address_line1: string;
    city: string;
    state: string;
    pincode: string;
    onboarding_step: number;
  } | null;
  branding: { primary_color: string; website_published: boolean } | null;
  presets: SpecialtyPresetService[];
}

export default function ClinicOnboardingPage() {
  const router = useRouter();
  const [state, setState] = React.useState<OnboardingPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState("profile");
  const [saving, setSaving] = React.useState(false);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  // Step 1: Profile
  const [displayName, setDisplayName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [addressLine1, setAddressLine1] = React.useState("");
  const [city, setCity] = React.useState("");
  const [clinicState, setClinicState] = React.useState("");
  const [pincode, setPincode] = React.useState("");

  // Step 2: Branding
  const [primaryColor, setPrimaryColor] = React.useState("#315CFF");
  const [autoAdjustColor, setAutoAdjustColor] = React.useState(true);

  // Step 5: Doctor
  const [doctorName, setDoctorName] = React.useState("");
  const [qualification, setQualification] = React.useState("BDS, MDS");
  const [specialty, setSpecialty] = React.useState("Dental");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiFetch<OnboardingPayload>("/api/v1/clinic/onboarding");
    if (res.error || !res.data) {
      setError(res.error?.message ?? "Unable to load onboarding state.");
      setLoading(false);
      return;
    }
    setState(res.data);
    setDisplayName(res.data.profile?.display_name ?? res.data.tenant.name);
    setPhone(res.data.profile?.phone ?? "");
    setEmail(res.data.profile?.email ?? "");
    setAddressLine1(res.data.profile?.address_line1 ?? "");
    setCity(res.data.profile?.city ?? "");
    setClinicState(res.data.profile?.state ?? "");
    setPincode(res.data.profile?.pincode ?? "");
    setPrimaryColor(res.data.branding?.primary_color ?? "#315CFF");
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    const res = await apiFetch("/api/v1/clinic/onboarding", {
      method: "POST",
      body: JSON.stringify({
        step: "profile",
        displayName,
        phone,
        email,
        addressLine1,
        city,
        state: clinicState,
        pincode,
      }),
    });
    setSaving(false);
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setToast({ type: "success", text: "Clinic profile saved." });
    setActiveTab("branding");
  }

  async function saveBranding(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    const res = await apiFetch<{ primaryColor: string }>("/api/v1/clinic/onboarding", {
      method: "POST",
      body: JSON.stringify({
        step: "branding",
        primaryColor,
        autoAdjustColor,
        websitePublished: true,
      }),
    });
    setSaving(false);
    if (res.error || !res.data) {
      setToast({ type: "error", text: res.error?.message ?? "Failed to save branding." });
      return;
    }
    setPrimaryColor(res.data.primaryColor);
    setToast({ type: "success", text: `Brand color saved (${res.data.primaryColor}).` });
    setActiveTab("services");
  }

  async function applyPresetServices() {
    if (!state) return;
    setSaving(true);
    setToast(null);
    const res = await apiFetch("/api/v1/clinic/onboarding", {
      method: "POST",
      body: JSON.stringify({
        step: "services",
        services: state.presets,
      }),
    });
    setSaving(false);
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setToast({ type: "success", text: "Specialty services saved." });
    setActiveTab("doctors");
  }

  async function saveDoctorAndFinish(e: React.FormEvent) {
    e.preventDefault();
    if (!state?.primaryBranch) {
      setToast({ type: "error", text: "Primary branch not found." });
      return;
    }
    setSaving(true);
    setToast(null);
    const res = await apiFetch("/api/v1/clinic/onboarding", {
      method: "POST",
      body: JSON.stringify({
        step: "doctors",
        branchId: state.primaryBranch.id,
        doctors: [
          {
            fullName: doctorName,
            qualification,
            specialty,
            slotDurationMinutes: 20,
          },
        ],
      }),
    });
    setSaving(false);
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    router.push("/app/dashboard");
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl space-y-4 px-6 py-10">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (error || !state) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10">
        <ErrorState description={error ?? "Unable to load onboarding."} onRetry={load} />
      </main>
    );
  }

  const contrastOk = isAccessibleOnWhite(primaryColor);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <header className="border-b border-[#E4E7EC] pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#315CFF]">
          Clinic Setup Wizard
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#172033]">{state.tenant.name}</h1>
        <p className="mt-1 text-sm text-[#667085]">
          Your progress is saved after each step. You can return anytime.
        </p>
      </header>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Saved" : "Check input"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
        <Tabs
          activeTabId={activeTab}
          onTabChange={setActiveTab}
          items={[
            {
              id: "profile",
              label: "1. Clinic Info",
              content: (
                <form onSubmit={saveProfile} className="grid gap-4 md:grid-cols-2">
                  <Input label="Clinic display name" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                  <Input label="Contact phone" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
                  <Input label="Clinic email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  <Input label="Address" required value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} />
                  <Input label="City" required value={city} onChange={(e) => setCity(e.target.value)} />
                  <Input label="State" required value={clinicState} onChange={(e) => setClinicState(e.target.value)} />
                  <Input label="Pincode" required value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="400001" />
                  <div className="md:col-span-2">
                    <Button type="submit" loading={saving}>
                      Save & Continue
                    </Button>
                  </div>
                </form>
              ),
            },
            {
              id: "branding",
              label: "2. Branding",
              content: (
                <form onSubmit={saveBranding} className="space-y-4">
                  <div className="flex flex-wrap items-end gap-4">
                    <Input
                      label="Primary brand color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      helperText="Must meet WCAG 4.5:1 contrast with white text"
                    />
                    <StatusBadge
                      label={contrastOk ? "WCAG AA Pass (≥ 4.5:1)" : "Low contrast (< 4.5:1)"}
                      variant={contrastOk ? "success" : "warning"}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-[#172033]">
                    <input
                      type="checkbox"
                      checked={autoAdjustColor}
                      onChange={(e) => setAutoAdjustColor(e.target.checked)}
                    />
                    Automatically darken brand color if contrast is below 4.5:1
                  </label>
                  <Button type="submit" loading={saving}>
                    Save Branding & Continue
                  </Button>
                </form>
              ),
            },
            {
              id: "services",
              label: "3. Services",
              content: (
                <div className="space-y-4">
                  <p className="text-sm text-[#667085]">
                    Recommended services for your specialty ({state.tenant.specialty ?? "dental"}):
                  </p>
                  <ul className="divide-y divide-[#E4E7EC] rounded-[8px] border border-[#E4E7EC]">
                    {state.presets.map((svc) => (
                      <li key={svc.name} className="flex items-center justify-between px-4 py-3 text-sm">
                        <div>
                          <p className="font-medium text-[#172033]">{svc.name}</p>
                          <p className="text-xs text-[#667085]">{svc.durationMinutes} mins</p>
                        </div>
                        <span className="font-medium text-[#172033]">
                          ₹{(svc.amountPaise / 100).toFixed(0)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button onClick={applyPresetServices} loading={saving}>
                    Save Specialty Services & Continue
                  </Button>
                </div>
              ),
            },
            {
              id: "doctors",
              label: "4. Doctors & Finish",
              content: (
                <form onSubmit={saveDoctorAndFinish} className="grid gap-4 md:grid-cols-2">
                  <Input
                    label="Primary doctor name"
                    required
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    placeholder="Dr. Ananya Sharma"
                  />
                  <Input
                    label="Qualification"
                    required
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                  />
                  <Input
                    label="Specialty"
                    required
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                  />
                  <div className="md:col-span-2">
                    <Button type="submit" loading={saving}>
                      Complete Clinic Onboarding
                    </Button>
                  </div>
                </form>
              ),
            },
          ]}
        />
      </div>
    </main>
  );
}
