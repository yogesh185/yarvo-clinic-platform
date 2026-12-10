"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Input, Skeleton, StatusBadge, Tabs, Toast } from "@yarvo/ui";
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

interface WorkingHourRow {
  day_of_week: number;
  opens_at: string | null;
  closes_at: string | null;
  is_closed: boolean;
}

interface SettingsState {
  tenant: { id: string; name: string; slug: string; specialty: string | null };
  primaryBranch: { id: string; name: string } | null;
  profile: {
    display_name: string;
    tagline: string;
    about: string;
    phone: string;
    whatsapp_number: string;
    email: string;
    address_line1: string;
    city: string;
    state: string;
    pincode: string;
  } | null;
  branding: {
    primary_color: string;
    website_published: boolean;
  } | null;
  bookingSettings: {
    auto_confirm: boolean;
    min_advance_minutes: number;
    max_advance_days: number;
    buffer_minutes: number;
  };
  workingHours: WorkingHourRow[];
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function ClinicSettingsPage() {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const [slug, setSlug] = React.useState("");
  const [branchId, setBranchId] = React.useState("");

  // Profile fields
  const [displayName, setDisplayName] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [about, setAbout] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [whatsappNumber, setWhatsappNumber] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [addressLine1, setAddressLine1] = React.useState("");
  const [city, setCity] = React.useState("");
  const [stateName, setStateName] = React.useState("");
  const [pincode, setPincode] = React.useState("");

  // Branding fields
  const [primaryColor, setPrimaryColor] = React.useState("#315CFF");
  const [autoAdjustColor, setAutoAdjustColor] = React.useState(true);
  const [websitePublished, setWebsitePublished] = React.useState(false);

  // Working hours & booking rules
  const [hours, setHours] = React.useState<
    Array<{ dayOfWeek: number; opensAt: string; closesAt: string; isClosed: boolean }>
  >(() =>
    DAY_NAMES.map((_, i) => ({
      dayOfWeek: i,
      opensAt: "09:00",
      closesAt: "18:00",
      isClosed: i === 0,
    })),
  );
  const [autoConfirm, setAutoConfirm] = React.useState(true);
  const [minAdvanceMinutes, setMinAdvanceMinutes] = React.useState(30);
  const [maxAdvanceDays, setMaxAdvanceDays] = React.useState(30);
  const [bufferMinutes, setBufferMinutes] = React.useState(5);

  const [sub, setSub] = React.useState<SubscriptionPayload["subscription"]>(null);
  const [invoices, setInvoices] = React.useState<InvoiceRow[]>([]);

  React.useEffect(() => {
    async function load() {
      setLoading(true);
      const [cfgRes, sRes, iRes] = await Promise.all([
        apiFetch<SettingsState>("/api/v1/clinic/settings"),
        apiFetch<SubscriptionPayload>("/api/v1/subscriptions/current"),
        apiFetch<{ invoices: InvoiceRow[] }>("/api/v1/subscriptions/invoices"),
      ]);
      if (cfgRes.data) {
        const d = cfgRes.data;
        setSlug(d.tenant.slug);
        setBranchId(d.primaryBranch?.id ?? "");
        if (d.profile) {
          setDisplayName(d.profile.display_name ?? d.tenant.name);
          setTagline(d.profile.tagline ?? "");
          setAbout(d.profile.about ?? "");
          setPhone(d.profile.phone ?? "");
          setWhatsappNumber(d.profile.whatsapp_number ?? "");
          setEmail(d.profile.email ?? "");
          setAddressLine1(d.profile.address_line1 ?? "");
          setCity(d.profile.city ?? "");
          setStateName(d.profile.state ?? "");
          setPincode(d.profile.pincode ?? "");
        } else {
          setDisplayName(d.tenant.name);
        }
        if (d.branding) {
          setPrimaryColor(d.branding.primary_color ?? "#315CFF");
          setWebsitePublished(Boolean(d.branding.website_published));
        }
        if (d.bookingSettings) {
          setAutoConfirm(d.bookingSettings.auto_confirm);
          setMinAdvanceMinutes(d.bookingSettings.min_advance_minutes);
          setMaxAdvanceDays(d.bookingSettings.max_advance_days);
          setBufferMinutes(d.bookingSettings.buffer_minutes);
        }
        if (d.workingHours.length > 0) {
          setHours(
            DAY_NAMES.map((_, i) => {
              const found = d.workingHours.find((w) => w.day_of_week === i);
              return {
                dayOfWeek: i,
                opensAt: found?.opens_at ? found.opens_at.slice(0, 5) : "09:00",
                closesAt: found?.closes_at ? found.closes_at.slice(0, 5) : "18:00",
                isClosed: found ? found.is_closed : i === 0,
              };
            }),
          );
        }
      }
      if (sRes.data) setSub(sRes.data.subscription);
      if (iRes.data) setInvoices(iRes.data.invoices);
      setLoading(false);
    }
    void load();
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    const res = await apiFetch("/api/v1/clinic/settings", {
      method: "PATCH",
      body: JSON.stringify({
        section: "profile",
        displayName,
        tagline,
        about,
        phone,
        whatsappNumber,
        email,
        addressLine1,
        city,
        state: stateName,
        pincode,
      }),
    });
    setSaving(false);
    setToast(
      res.error
        ? { type: "error", text: res.error.message }
        : { type: "success", text: "Clinic profile & contact details updated." },
    );
  }

  async function handleSaveBranding(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    const res = await apiFetch<{ primaryColor: string }>("/api/v1/clinic/settings", {
      method: "PATCH",
      body: JSON.stringify({
        section: "branding",
        primaryColor,
        autoAdjustColor,
        websitePublished,
      }),
    });
    setSaving(false);
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    if (res.data?.primaryColor) {
      setPrimaryColor(res.data.primaryColor);
    }
    setToast({ type: "success", text: "Branding & public website visibility updated." });
  }

  async function handleSaveHoursAndBooking(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast(null);

    const [hRes, bRes] = await Promise.all([
      branchId
        ? apiFetch("/api/v1/clinic/settings", {
            method: "PATCH",
            body: JSON.stringify({
              section: "working_hours",
              branchId,
              hours: hours.map((h) => ({
                dayOfWeek: h.dayOfWeek,
                opensAt: h.isClosed ? null : h.opensAt,
                closesAt: h.isClosed ? null : h.closesAt,
                isClosed: h.isClosed,
              })),
            }),
          })
        : Promise.resolve({ error: null }),
      apiFetch("/api/v1/clinic/settings", {
        method: "PATCH",
        body: JSON.stringify({
          section: "booking",
          autoConfirm,
          minAdvanceMinutes,
          maxAdvanceDays,
          bufferMinutes,
        }),
      }),
    ]);

    setSaving(false);
    const errMsg = hRes.error?.message ?? bRes.error?.message;
    setToast(
      errMsg
        ? { type: "error", text: errMsg }
        : { type: "success", text: "Working hours & booking rules updated." },
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172033]">Clinic Settings</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Manage clinic profile, WCAG branding, working hours, booking rules, and billing.
          </p>
        </div>
        {slug && (
          <Link href={`/c/${slug}`} target="_blank">
            <Button variant="secondary" size="sm">
              View Public Website ↗
            </Button>
          </Link>
        )}
      </header>

      {toast && (
        <Toast
          variant={toast.type}
          title={toast.type === "success" ? "Saved" : "Error"}
          description={toast.text}
          onDismiss={() => setToast(null)}
        />
      )}

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="rounded-[12px] border border-[#E4E7EC] bg-white p-6">
          <Tabs
            items={[
              {
                id: "profile",
                label: "Profile & Contact",
                content: (
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <Input
                        label="Clinic Display Name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        required
                      />
                      <Input
                        label="Tagline"
                        value={tagline}
                        onChange={(e) => setTagline(e.target.value)}
                        placeholder="Trusted dental & implant care"
                      />
                      <Input
                        label="Phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                      />
                      <Input
                        label="WhatsApp Number"
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                      />
                      <Input
                        label="Clinic Email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                      <Input
                        label="Address Line 1"
                        value={addressLine1}
                        onChange={(e) => setAddressLine1(e.target.value)}
                        required
                      />
                      <Input
                        label="City"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        required
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label="State"
                          value={stateName}
                          onChange={(e) => setStateName(e.target.value)}
                          required
                        />
                        <Input
                          label="Pincode"
                          value={pincode}
                          onChange={(e) => setPincode(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#172033]">
                        About Clinic
                      </label>
                      <textarea
                        rows={3}
                        value={about}
                        onChange={(e) => setAbout(e.target.value)}
                        className="w-full rounded-[8px] border border-[#E4E7EC] px-3 py-2 text-sm text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#315CFF]"
                      />
                    </div>
                    <Button type="submit" loading={saving}>
                      Save Profile
                    </Button>
                  </form>
                ),
              },
              {
                id: "branding",
                label: "Branding & Website",
                content: (
                  <form onSubmit={handleSaveBranding} className="space-y-4 max-w-lg">
                    <div className="flex items-end gap-3">
                      <Input
                        label="Primary Brand Color (Hex)"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                      />
                      <input
                        type="color"
                        aria-label="Pick brand color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="h-10 w-12 cursor-pointer rounded-[8px] border border-[#E4E7EC] p-1"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-[#172033]">
                      <input
                        type="checkbox"
                        checked={autoAdjustColor}
                        onChange={(e) => setAutoAdjustColor(e.target.checked)}
                        className="h-4 w-4 accent-[#315CFF]"
                      />
                      Auto-adjust color to meet WCAG 4.5:1 contrast on white text
                    </label>
                    <label className="flex items-center gap-2 text-sm text-[#172033]">
                      <input
                        type="checkbox"
                        checked={websitePublished}
                        onChange={(e) => setWebsitePublished(e.target.checked)}
                        className="h-4 w-4 accent-[#315CFF]"
                      />
                      Publish public clinic website (`/c/{slug}`)
                    </label>
                    <Button type="submit" loading={saving}>
                      Save Branding
                    </Button>
                  </form>
                ),
              },
              {
                id: "hours",
                label: "Hours & Booking",
                content: (
                  <form onSubmit={handleSaveHoursAndBooking} className="space-y-6">
                    <div className="grid gap-3 md:grid-cols-3">
                      <Input
                        label="Min Advance Notice (mins)"
                        type="number"
                        value={String(minAdvanceMinutes)}
                        onChange={(e) => setMinAdvanceMinutes(Number(e.target.value) || 0)}
                      />
                      <Input
                        label="Max Advance Window (days)"
                        type="number"
                        value={String(maxAdvanceDays)}
                        onChange={(e) => setMaxAdvanceDays(Number(e.target.value) || 30)}
                      />
                      <Input
                        label="Buffer Between Slots (mins)"
                        type="number"
                        value={String(bufferMinutes)}
                        onChange={(e) => setBufferMinutes(Number(e.target.value) || 0)}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-[#172033]">
                      <input
                        type="checkbox"
                        checked={autoConfirm}
                        onChange={(e) => setAutoConfirm(e.target.checked)}
                        className="h-4 w-4 accent-[#315CFF]"
                      />
                      Auto-confirm online bookings immediately (otherwise starts as Requested)
                    </label>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
                        Weekly Clinic Hours
                      </p>
                      {hours.map((h, idx) => (
                        <div
                          key={h.dayOfWeek}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#E4E7EC] px-3 py-2"
                        >
                          <label className="flex w-32 items-center gap-2 text-sm font-medium text-[#172033]">
                            <input
                              type="checkbox"
                              checked={!h.isClosed}
                              onChange={(e) => {
                                const next = [...hours];
                                next[idx] = { ...h, isClosed: !e.target.checked };
                                setHours(next);
                              }}
                              className="h-4 w-4 accent-[#315CFF]"
                            />
                            {DAY_NAMES[h.dayOfWeek]}
                          </label>
                          {h.isClosed ? (
                            <span className="text-xs text-[#667085]">Closed</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <input
                                type="time"
                                value={h.opensAt}
                                onChange={(e) => {
                                  const next = [...hours];
                                  next[idx] = { ...h, opensAt: e.target.value };
                                  setHours(next);
                                }}
                                className="h-9 rounded-[8px] border border-[#E4E7EC] px-2 text-xs"
                              />
                              <span className="text-xs text-[#667085]">to</span>
                              <input
                                type="time"
                                value={h.closesAt}
                                onChange={(e) => {
                                  const next = [...hours];
                                  next[idx] = { ...h, closesAt: e.target.value };
                                  setHours(next);
                                }}
                                className="h-9 rounded-[8px] border border-[#E4E7EC] px-2 text-xs"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <Button type="submit" loading={saving}>
                      Save Hours &amp; Booking Rules
                    </Button>
                  </form>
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
      )}
    </div>
  );
}
