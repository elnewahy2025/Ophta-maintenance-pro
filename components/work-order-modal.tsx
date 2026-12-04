"use client";

import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import type { Device, WOPriority, WOType } from "@/lib/types";
import { d } from "@/lib/utils";
import { Button, Field, Input, Modal, Select, Textarea } from "./ui";

const TYPES: WOType[] = ["Corrective", "Preventive", "Calibration", "Inspection", "Installation"];
const PRIORITIES: WOPriority[] = ["Critical", "High", "Medium", "Low"];

export function WorkOrderModal({ open, onClose, device, onCreated }: {
  open: boolean;
  onClose: () => void;
  device?: Device;
  onCreated?: (id: string) => void;
}) {
  const { state, addWorkOrder, canWrite, notify } = useStore();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<WOType>("Corrective");
  const [deviceId, setDeviceId] = useState(device?.id ?? state.devices[0]?.id ?? "");
  const [priority, setPriority] = useState<WOPriority>("Medium");
  const [assigneeId, setAssigneeId] = useState(state.team[1]?.id ?? "");
  const [dueAt, setDueAt] = useState(d(3));
  const [slaHours, setSlaHours] = useState(48);
  const [description, setDescription] = useState("");
  const [checklist, setChecklist] = useState("Reproduce and confirm fault\nIdentify root cause\nRepair and verify\nClinical sign-off");

  const selectedDevice = useMemo(() => state.devices.find((item) => item.id === deviceId), [state.devices, deviceId]);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setType("Corrective");
    setDeviceId(device?.id ?? state.devices[0]?.id ?? "");
    setPriority("Medium");
    setAssigneeId(state.team[1]?.id ?? "");
    setDueAt(d(3));
    setSlaHours(48);
    setDescription("");
    setChecklist("Reproduce and confirm fault\nIdentify root cause\nRepair and verify\nClinical sign-off");
  }, [open, device, state.devices, state.team]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!title.trim() || !deviceId) return notify("Add a title and select a device", "warning");
    const id = await addWorkOrder({
      title: title.trim(),
      type,
      deviceId,
      priority,
      status: "Open",
      assigneeId,
      createdAt: new Date().toISOString(),
      dueAt,
      description: description.trim() || "No description provided.",
      checklist: checklist.split("\n").map((line) => line.trim()).filter(Boolean).map((label, index) => ({ id: `c${index + 1}`, label, done: false })),
      parts: [],
      laborHours: 0,
      cost: 0,
      downtimeHours: 0,
      slaHours
    });
    if (!id) return;
    onClose();
    onCreated?.(id);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create work order"
      subtitle="Dispatch a corrective, preventive, calibration, or inspection job."
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" icon="plus" onClick={submit}>Create work order</Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Work order title" required className="sm:col-span-2">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. OCT reference arm signal drift" />
        </Field>
        <Field label="Type">
          <Select value={type} onChange={(event) => setType(event.target.value as WOType)}>
            {TYPES.map((item) => <option key={item}>{item}</option>)}
          </Select>
        </Field>
        <Field label="Device" required>
          <Select value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
            {state.devices.filter((item) => item.status !== "Retired").map((item) => (
              <option key={item.id} value={item.id}>{item.tag} · {item.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Priority">
          <Select value={priority} onChange={(event) => setPriority(event.target.value as WOPriority)}>
            {PRIORITIES.map((item) => <option key={item}>{item}</option>)}
          </Select>
        </Field>
        <Field label="Assign to">
          <Select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
            {state.team.map((member) => <option key={member.id} value={member.id}>{member.name} — {member.role}</option>)}
          </Select>
        </Field>
        <Field label="Due date">
          <Input type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
        </Field>
        <Field label="SLA target (hours)">
          <Input type="number" min={1} value={slaHours} onChange={(event) => setSlaHours(Number(event.target.value))} />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What was observed, by whom, and any clinical impact…" />
        </Field>
        <Field label="Checklist (one item per line)" className="sm:col-span-2" hint="Technicians will tick these off during execution.">
          <Textarea value={checklist} onChange={(event) => setChecklist(event.target.value)} className="min-h-[110px] font-mono text-[12px]" />
        </Field>
        {selectedDevice && (
          <div className="rounded-lg border border-line bg-raised/60 px-3.5 py-3 text-[11.5px] text-muted sm:col-span-2">
            <span className="font-semibold text-ink">{selectedDevice.name}</span> · {selectedDevice.tag} · {selectedDevice.department} · criticality {selectedDevice.criticality.toLowerCase()}
          </div>
        )}
      </form>
    </Modal>
  );
}
