"use client";

import * as React from "react";
import {
  Button,
  Drawer,
  EmptyState,
  Input,
  Skeleton,
  StatusBadge,
  Toast,
} from "@yarvo/ui";
import { apiFetch } from "@yarvo/api-client";

interface ServiceRow {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  is_active: boolean;
  clinic_service_prices: Array<{ amount_paise: number; currency: string }> | null;
}

export default function ServicesManagementPage() {
  const [services, setServices] = React.useState<ServiceRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingService, setEditingService] = React.useState<ServiceRow | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState(20);
  const [priceInr, setPriceInr] = React.useState(500);

  const loadServices = React.useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ services: ServiceRow[] }>("/api/v1/clinic/services");
    if (res.data) {
      setServices(res.data.services);
    } else if (res.error) {
      setToast({ type: "error", text: res.error.message });
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadServices();
  }, [loadServices]);

  function openCreate() {
    setEditingService(null);
    setName("");
    setDescription("");
    setDurationMinutes(20);
    setPriceInr(500);
    setDrawerOpen(true);
  }

  function openEdit(svc: ServiceRow) {
    setEditingService(svc);
    setName(svc.name);
    setDescription(svc.description ?? "");
    setDurationMinutes(svc.duration_minutes);
    const paise = svc.clinic_service_prices?.[0]?.amount_paise ?? 0;
    setPriceInr(Math.round(paise / 100));
    setDrawerOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    const payload = {
      name,
      description,
      durationMinutes,
      amountPaise: Math.max(0, Math.round(priceInr * 100)),
    };

    const res = editingService
      ? await apiFetch(`/api/v1/clinic/services/${editingService.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        })
      : await apiFetch("/api/v1/clinic/services", {
          method: "POST",
          body: JSON.stringify(payload),
        });

    setSaving(false);
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setDrawerOpen(false);
    setToast({
      type: "success",
      text: editingService ? "Service updated." : "Service added to clinic catalog.",
    });
    await loadServices();
  }

  async function handleToggleActive(svc: ServiceRow) {
    const res = await apiFetch(`/api/v1/clinic/services/${svc.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !svc.is_active }),
    });
    if (res.error) {
      setToast({ type: "error", text: res.error.message });
      return;
    }
    setToast({
      type: "success",
      text: `${svc.name} marked ${!svc.is_active ? "active" : "inactive"}.`,
    });
    await loadServices();
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172033]">
            Services &amp; Pricing
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            Configure consultation types, durations, and transparent INR fees.
          </p>
        </div>
        <Button onClick={openCreate}>+ Add Service</Button>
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
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : services.length === 0 ? (
        <EmptyState
          title="No services configured"
          description="Add consultation or treatment services so patients can choose one during booking."
          action={<Button onClick={openCreate}>Add First Service</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {services.map((svc) => {
            const paise = svc.clinic_service_prices?.[0]?.amount_paise ?? 0;
            return (
              <div
                key={svc.id}
                className="flex flex-col justify-between rounded-[12px] border border-[#E4E7EC] bg-white p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#172033]">{svc.name}</h2>
                    <StatusBadge
                      label={svc.is_active ? "Active" : "Paused"}
                      variant={svc.is_active ? "success" : "neutral"}
                    />
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#667085]">
                    <span className="font-semibold text-[#172033]">
                      ₹{(paise / 100).toFixed(0)}
                    </span>
                    <span>•</span>
                    <span>{svc.duration_minutes} mins</span>
                  </div>
                  {svc.description && (
                    <p className="text-xs leading-relaxed text-[#667085]">{svc.description}</p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E4E7EC] pt-3">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(svc)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleToggleActive(svc)}
                  >
                    {svc.is_active ? "Pause" : "Activate"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingService ? "Edit Service" : "Add Service"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Service Name"
            placeholder="General Consultation"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Duration (Minutes)"
              type="number"
              min={5}
              max={240}
              value={String(durationMinutes)}
              onChange={(e) => setDurationMinutes(Number(e.target.value) || 20)}
              required
            />
            <Input
              label="Fee (INR ₹)"
              type="number"
              min={0}
              value={String(priceInr)}
              onChange={(e) => setPriceInr(Number(e.target.value) || 0)}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#172033]">
              Description (Optional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Comprehensive evaluation and treatment plan."
              className="w-full rounded-[8px] border border-[#E4E7EC] px-3 py-2 text-sm text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#315CFF]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingService ? "Save Changes" : "Create Service"}
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
