"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import type { Criticality, DeviceStatus } from "@/lib/types";
import { d } from "@/lib/utils";
import { Button, Field, Input, Modal, Select, Textarea } from "./ui";

const CATEGORIES = [
  "Rotating Equipment", "Pump / Compressor", "Electrical", "HVAC", "Instrumentation",
  "Laser", "Ultrasound", "Imaging", "Conveyor", "Tooling", "Other"
];

export function DeviceModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (id: string) => void }) {
  const { state, addDevice, canWrite, notify } = useStore();
  const [name, setName] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [model, setModel] = useState("");
  const [serial, setSerial] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [siteId, setSiteId] = useState(state.sites[0]?.id ?? "");
  const [department, setDepartment] = useState("");
  const [criticality, setCriticality] = useState<Criticality>("High");
  const [status, setStatus] = useState<DeviceStatus>("Operational");
  const [purchaseDate, setPurchaseDate] = useState(d(-30));
  const [warrantyEnd, setWarrantyEnd] = useState(d(335));
  const [amcEnd, setAmcEnd] = useState(d(335));
  const [nextPm, setNextPm] = useState(d(30));
  const [purchaseValue, setPurchaseValue] = useState(25000);
  const [vendorId, setVendorId] = useState(state.vendors[0]?.id ?? "");
  const [clientId, setClientId] = useState("");
  const [firmware, setFirmware] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(""); setManufacturer(""); setModel(""); setSerial(""); setCategory(CATEGORIES[0]);
    setSiteId(state.sites[0]?.id ?? ""); setDepartment(""); setCriticality("High"); setStatus("Operational");
    setPurchaseDate(d(-30)); setWarrantyEnd(d(335)); setAmcEnd(d(335)); setNextPm(d(30)); setPurchaseValue(25000);
    setVendorId(state.vendors[0]?.id ?? ""); setClientId(""); setFirmware(""); setNotes("");
  }, [open, state.sites, state.vendors]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!name.trim() || !manufacturer.trim() || !model.trim() || !serial.trim()) return notify("Complete the asset identity fields", "warning");
    const id = await addDevice({
      name: name.trim(), manufacturer: manufacturer.trim(), model: model.trim(), serial: serial.trim(),
      category, siteId, department: department.trim() || "Unassigned", status, criticality,
      purchaseDate, warrantyEnd, amcEnd, lastPm: null, nextPm, usageHours: 0, purchaseValue,
      vendorId, clientId: clientId || undefined, notes: notes.trim(), firmware: firmware.trim() || "n/a"
    });
    if (!id) return;
    onClose();
    onCreated?.(id);
  };

  return (
    <Modal open={open} onClose={onClose} title="Commission a new asset" subtitle="Register a device into the maintenance program." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="plus" onClick={submit}>Add asset</Button></>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Device name" required><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Atlas Compressor 6000" /></Field>
        <Field label="Category"><Select value={category} onChange={(event) => setCategory(event.target.value)}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</Select></Field>
        <Field label="Manufacturer" required><Input value={manufacturer} onChange={(event) => setManufacturer(event.target.value)} placeholder="Atlas" /></Field>
        <Field label="Model" required><Input value={model} onChange={(event) => setModel(event.target.value)} placeholder="C-6000" /></Field>
        <Field label="Serial number" required><Input value={serial} onChange={(event) => setSerial(event.target.value)} placeholder="AT-C6K-00000" /></Field>
        <Field label="Firmware / software"><Input value={firmware} onChange={(event) => setFirmware(event.target.value)} placeholder="v11.4.2" /></Field>
        <Field label="Site"><Select value={siteId} onChange={(event) => setSiteId(event.target.value)}>{state.sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}</Select></Field>
        <Field label="Department / room"><Input value={department} onChange={(event) => setDepartment(event.target.value)} placeholder="Workshop bay" /></Field>
        <Field label="Service criticality"><Select value={criticality} onChange={(event) => setCriticality(event.target.value as Criticality)}>{["High", "Medium", "Low"].map((item) => <option key={item}>{item}</option>)}</Select></Field>
        <Field label="Status"><Select value={status} onChange={(event) => setStatus(event.target.value as DeviceStatus)}>{["Operational", "In Maintenance", "Fault", "Retired"].map((item) => <option key={item}>{item}</option>)}</Select></Field>
        <Field label="Purchase date"><Input type="date" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} /></Field>
        <Field label="Purchase value (USD)"><Input type="number" value={purchaseValue} onChange={(event) => setPurchaseValue(Number(event.target.value))} /></Field>
        <Field label="Warranty end"><Input type="date" value={warrantyEnd} onChange={(event) => setWarrantyEnd(event.target.value)} /></Field>
        <Field label="AMC / service contract end"><Input type="date" value={amcEnd} onChange={(event) => setAmcEnd(event.target.value)} /></Field>
        <Field label="First PM due"><Input type="date" value={nextPm} onChange={(event) => setNextPm(event.target.value)} /></Field>
        <Field label="Primary vendor"><Select value={vendorId} onChange={(event) => setVendorId(event.target.value)}>{state.vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}</Select></Field>
        <Field label="Client (owner)" hint="Links this asset to a customer portal account."><Select value={clientId} onChange={(event) => setClientId(event.target.value)}><option value="">No client</option>{state.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</Select></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Access requirements, known issues, storage location…" /></Field>
      </form>
    </Modal>
  );
}
