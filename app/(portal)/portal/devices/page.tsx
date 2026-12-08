"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { Button, Card, CardHeader, Badge, Field, Input, Modal, Select, Textarea } from "@/components/ui";
import { fmtDate, downloadPdf } from "@/lib/utils";
import {
  DEFAULT_DEVICE_CATEGORY,
  DEVICE_CATEGORY_GROUPS,
  DEVICE_CATEGORY_MAX_LENGTH,
  OTHER_DEVICE_CATEGORY
} from "@/lib/device-categories";

const emptyForm = {
  name: "",
  category: DEFAULT_DEVICE_CATEGORY,
  customCategory: "",
  manufacturer: "",
  model: "",
  serial: "",
  location: "",
  purchaseDate: "",
  warrantyEnd: "",
  notes: ""
};

export default function PortalDevices() {
  const { state, addDevice, notify } = useStore();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const update = <K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const close = () => {
    if (busy) return;
    setOpen(false);
    setForm(emptyForm);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return notify("Give the equipment a name", "warning");
    const resolvedCategory = (form.category === OTHER_DEVICE_CATEGORY ? form.customCategory.trim() : form.category).slice(0, DEVICE_CATEGORY_MAX_LENGTH);
    if (!resolvedCategory) return notify("Enter the device category name", "warning");
    setBusy(true);
    try {
      const id = await addDevice({
        name: form.name.trim(),
        category: resolvedCategory,
        manufacturer: form.manufacturer.trim(),
        model: form.model.trim(),
        serial: form.serial.trim(),
        location: form.location.trim(),
        purchaseDate: form.purchaseDate || undefined,
        warrantyEnd: form.warrantyEnd || undefined,
        notes: form.notes.trim()
      });
      if (!id) return;
      setOpen(false);
      setForm(emptyForm);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">My devices</h1>
          <p className="mt-1 text-sm text-muted">Equipment registered to your account and its current service status.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={async () => { try { await downloadPdf("devices", "my-devices.pdf"); } catch {} }}>Download PDF</Button>
          <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>Add device</Button>
        </div>
      </div>

      <Card>
        <CardHeader title="Devices" subtitle={state.devices.length + " device(s)"} />
        <div className="p-0 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
              <tr><th className="px-5 py-3">Tag</th><th className="px-5 py-3">Device</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Serial</th><th className="px-5 py-3">Warranty end</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {state.devices.map((d) => (
                <tr key={d.id} className="hover:bg-raised">
                  <td className="px-5 py-3 font-medium text-ink">{d.tag}</td>
                  <td className="px-5 py-3 text-ink"><div>{d.name}</div><div className="text-xs text-muted">{[d.manufacturer, d.model].filter(Boolean).join(" ") || d.category}</div></td>
                  <td className="px-5 py-3 text-muted">{d.department || "—"}</td>
                  <td className="px-5 py-3"><Badge tone={d.status === "Operational" ? "good" : d.status === "Fault" ? "danger" : "warn"}>{d.status}</Badge></td>
                  <td className="px-5 py-3 text-muted">{d.serial || "—"}</td>
                  <td className="px-5 py-3 text-muted">{d.warrantyEnd ? fmtDate(d.warrantyEnd) : "—"}</td>
                </tr>
              ))}
              {state.devices.length === 0 && (
                <tr>
                  <td className="px-5 py-10 text-center text-sm text-muted" colSpan={6}>
                    No devices yet. Add the equipment we should service for you.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={open}
        onClose={close}
        title="Add a device"
        subtitle="Register equipment so service requests and work orders can reference it."
        footer={
          <>
            <Button onClick={close} disabled={busy}>Cancel</Button>
            <Button variant="primary" icon="plus" onClick={submit} disabled={busy}>{busy ? "Adding…" : "Add device"}</Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Equipment name" required>
            <Input value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. Topcon slit lamp" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <Select value={form.category} onChange={(event) => update("category", event.target.value)}>
                {DEVICE_CATEGORY_GROUPS.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.options.map((item) => <option key={item}>{item}</option>)}
                  </optgroup>
                ))}
              </Select>
            </Field>
            {form.category === OTHER_DEVICE_CATEGORY && (
              <Field label="Category name" required>
                <Input value={form.customCategory} onChange={(event) => update("customCategory", event.target.value)} maxLength={DEVICE_CATEGORY_MAX_LENGTH} placeholder="e.g. Portable fundus camera" required />
              </Field>
            )}
            <Field label="Location">
              <Input value={form.location} onChange={(event) => update("location", event.target.value)} placeholder="Clinic, theatre or room" />
            </Field>
            <Field label="Manufacturer">
              <Input value={form.manufacturer} onChange={(event) => update("manufacturer", event.target.value)} placeholder="e.g. Topcon" />
            </Field>
            <Field label="Model">
              <Input value={form.model} onChange={(event) => update("model", event.target.value)} placeholder="e.g. SL-D701" />
            </Field>
            <Field label="Serial number">
              <Input value={form.serial} onChange={(event) => update("serial", event.target.value)} placeholder="Nameplate serial" />
            </Field>
            <Field label="Purchase date" hint="Optional">
              <Input type="date" value={form.purchaseDate} onChange={(event) => update("purchaseDate", event.target.value)} />
            </Field>
            <Field label="Warranty end" hint="Optional">
              <Input type="date" value={form.warrantyEnd} onChange={(event) => update("warrantyEnd", event.target.value)} />
            </Field>
          </div>
          <Field label="Notes" hint="Anything the service team should know">
            <Textarea rows={3} value={form.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Access requirements, known faults, operating hours…" />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
