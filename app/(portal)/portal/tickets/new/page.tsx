"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { TicketCategory, TicketPhotoInput, TicketSeverity } from "@/lib/types";
import { Icon } from "@/components/icons";

const CATEGORIES: TicketCategory[] = [
  "Mechanical",
  "Electrical",
  "HVAC",
  "Plumbing",
  "Hydraulic",
  "Controls",
  "Safety",
  "Other"
];

const SEVERITIES: { value: TicketSeverity; label: string; detail: string }[] = [
  { value: "Critical", label: "Critical", detail: "Safety risk, line stoppage, or equipment unusable" },
  { value: "High", label: "High", detail: "Major impact, intermittent failure, or degraded output" },
  { value: "Medium", label: "Medium", detail: "Noticeable issue but work can continue" },
  { value: "Low", label: "Low", detail: "Cosmetic or routine request" }
];

const MAX_PHOTOS = 5;
const MAX_DIMENSION = 1280;
const TARGET_BYTES = 850_000;

const inputClass =
  "h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const labelClass = "text-xs font-semibold uppercase tracking-wide text-muted";
const textareaClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The photo could not be read."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The photo could not be decoded."));
    image.src = src;
  });
}

async function compressPhoto(file: File): Promise<TicketPhotoInput> {
  const source = await readFile(file);
  const image = await loadImage(source);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Photo compression is not supported in this browser.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  let quality = 0.82;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > TARGET_BYTES && quality > 0.4) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  const base64 = dataUrl.split(",")[1] ?? "";
  return {
    filename: `${file.name.replace(/\.[^.]+$/, "") || "photo"}.jpg`,
    mime: "image/jpeg",
    size: Math.max(1, Math.floor(base64.length * 0.75)),
    dataUrl
  };
}

export default function NewTicketPage() {
  const router = useRouter();
  const { addTicket, notify, currentUser, state } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState("");
  const [photos, setPhotos] = useState<TicketPhotoInput[]>([]);
  const [form, setForm] = useState({
    title: "",
    equipmentName: "",
    assetTag: "",
    location: "",
    category: "Mechanical" as TicketCategory,
    severity: "Medium" as TicketSeverity,
    issue: "",
    startedAt: "",
    downtimeImpact: "",
    contactName: currentUser.name,
    contactPhone: "",
    preferredVisit: "",
    safetyNotes: "",
    accessNotes: ""
  });

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const chooseDevice = (id: string) => {
    setDeviceId(id);
    const device = state.devices.find((item) => item.id === id);
    if (!device) return;
    setForm((previous) => ({
      ...previous,
      equipmentName: device.name,
      assetTag: device.tag,
      location: device.department
    }));
  };

  const addPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      notify(`You can attach up to ${MAX_PHOTOS} photos.`, "warning");
      return;
    }
    const selected = Array.from(files).slice(0, room);
    const compressed: TicketPhotoInput[] = [];
    for (const file of selected) {
      if (!file.type.startsWith("image/")) {
        notify(`${file.name} is not an image and was skipped.`, "warning");
        continue;
      }
      try {
        compressed.push(await compressPhoto(file));
      } catch {
        notify(`${file.name} could not be processed.`, "error");
      }
    }
    if (compressed.length) setPhotos((previous) => [...previous, ...compressed]);
    if (files.length > room) notify(`Only ${room} more photo${room === 1 ? "" : "s"} could be added.`, "info");
    if (fileRef.current) fileRef.current.value = "";
  };

  const removePhoto = (index: number) => setPhotos((previous) => previous.filter((_, item) => item !== index));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!form.title.trim()) return setError("Give the request a short title.");
    if (!form.issue.trim()) return setError("Describe what happened and what you have observed.");
    setBusy(true);
    const id = await addTicket({
      title: form.title.trim(),
      reportedBy: currentUser.name,
      issue: form.issue.trim(),
      severity: form.severity,
      category: form.category,
      deviceId: deviceId || undefined,
      equipmentName: form.equipmentName.trim(),
      assetTag: form.assetTag.trim(),
      location: form.location.trim(),
      contactName: form.contactName.trim(),
      contactPhone: form.contactPhone.trim(),
      contactEmail: currentUser.email,
      preferredVisit: form.preferredVisit.trim(),
      startedAt: form.startedAt ? new Date(form.startedAt).toISOString() : "",
      downtimeImpact: form.downtimeImpact.trim(),
      safetyNotes: form.safetyNotes.trim(),
      accessNotes: form.accessNotes.trim(),
      photos
    });
    if (!id) {
      setBusy(false);
      setError("The request could not be submitted. Check the details and try again.");
      return;
    }
    router.push(`/portal/tickets/${id}`);
    router.refresh();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted">Client service portal</div>
        <h1 className="mt-1 text-2xl font-semibold text-ink">New service request</h1>
        <p className="mt-1 text-sm text-muted">
          Tell us what is happening with the equipment. Photos, access notes and impact help the service team respond faster.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-5">
        <section className="space-y-4 rounded-xl border border-line bg-surface p-5">
          <div>
            <div className="text-sm font-semibold text-ink">Request</div>
            <div className="text-xs text-muted">A short summary and the full description.</div>
          </div>
          <div className="space-y-1.5">
            <label className={labelClass} htmlFor="title">Title <span className="text-danger">*</span></label>
            <input id="title" className={inputClass} value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="e.g. Conveyor motor overheating" required />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass} htmlFor="issue">What happened? <span className="text-danger">*</span></label>
            <textarea id="issue" className={cn(textareaClass, "min-h-[130px]")} value={form.issue} onChange={(event) => update("issue", event.target.value)} placeholder="Describe the symptom, when it started, what you have tried, and any error messages or unusual noise." required />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="category">Category</label>
              <select id="category" className={inputClass} value={form.category} onChange={(event) => update("category", event.target.value as TicketCategory)}>
                {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="startedAt">When did it start?</label>
              <input id="startedAt" type="datetime-local" className={inputClass} value={form.startedAt} onChange={(event) => update("startedAt", event.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <span className={labelClass}>Priority</span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SEVERITIES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => update("severity", item.value)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-left transition",
                    form.severity === item.value ? "border-brand bg-brand-50 ring-1 ring-brand dark:bg-brand-500/10" : "border-line hover:border-brand/40"
                  )}
                >
                  <span className="flex items-center justify-between text-xs font-semibold text-ink">
                    {item.label}
                    {form.severity === item.value && <Icon name="checkCircle" size={14} />}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted">{item.detail}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-line bg-surface p-5">
          <div>
            <div className="text-sm font-semibold text-ink">Equipment</div>
            <div className="text-xs text-muted">Pick one of your registered devices, or describe equipment that is not in the list yet.</div>
          </div>
          {state.devices.length > 0 && (
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="device">My device</label>
              <select id="device" className={inputClass} value={deviceId} onChange={(event) => chooseDevice(event.target.value)}>
                <option value="">Not listed / describe below</option>
                {state.devices.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.tag} · {device.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="equipmentName">Equipment name</label>
              <input id="equipmentName" className={inputClass} value={form.equipmentName} onChange={(event) => update("equipmentName", event.target.value)} placeholder="Conveyor drive 2" />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="assetTag">Asset tag / serial number</label>
              <input id="assetTag" className={inputClass} value={form.assetTag} onChange={(event) => update("assetTag", event.target.value)} placeholder="CNV-2041 / SN 88412" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className={labelClass} htmlFor="location">Location on site</label>
              <input id="location" className={inputClass} value={form.location} onChange={(event) => update("location", event.target.value)} placeholder="Building B, packing line 3" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className={labelClass} htmlFor="downtimeImpact">Downtime / production impact</label>
            <textarea id="downtimeImpact" className={cn(textareaClass, "min-h-[70px]")} value={form.downtimeImpact} onChange={(event) => update("downtimeImpact", event.target.value)} placeholder="Line stopped, running at reduced speed, no impact yet..." />
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-line bg-surface p-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-ink">Photos</div>
              <div className="text-xs text-muted">Up to {MAX_PHOTOS} images. Photos are compressed before upload.</div>
            </div>
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-raised">
              <Icon name="camera" size={14} /> Add photos
            </button>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => void addPhotos(event.target.files)} />
          </div>
          {photos.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((photo, index) => (
                <div key={`${photo.filename}-${index}`} className="group relative overflow-hidden rounded-lg border border-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.dataUrl} alt={photo.filename} className="h-24 w-full object-cover" />
                  <div className="truncate px-2 py-1 text-[10px] text-muted">{photo.filename}</div>
                  <button type="button" onClick={() => removePhoto(index)} aria-label="Remove photo" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white opacity-90 transition hover:bg-black">
                    <Icon name="x" size={12} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-xs text-muted">
              No photos attached yet. A wide shot of the equipment and a close-up of the fault help a lot.
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-xl border border-line bg-surface p-5">
          <div>
            <div className="text-sm font-semibold text-ink">Contact & access</div>
            <div className="text-xs text-muted">Who should our technician ask for, and how do they get to the equipment?</div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="contactName">On-site contact</label>
              <input id="contactName" className={inputClass} value={form.contactName} onChange={(event) => update("contactName", event.target.value)} placeholder="Name of the person on site" />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="contactPhone">Contact phone</label>
              <input id="contactPhone" type="tel" className={inputClass} value={form.contactPhone} onChange={(event) => update("contactPhone", event.target.value)} placeholder="+1 (555) 010-2200" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className={labelClass} htmlFor="preferredVisit">Preferred visit window</label>
              <input id="preferredVisit" className={inputClass} value={form.preferredVisit} onChange={(event) => update("preferredVisit", event.target.value)} placeholder="e.g. Weekday mornings, after 14:00, before Friday" />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="safetyNotes">Safety notes</label>
              <textarea id="safetyNotes" className={cn(textareaClass, "min-h-[70px]")} value={form.safetyNotes} onChange={(event) => update("safetyNotes", event.target.value)} placeholder="Lockout/tagout, PPE, hot work, confined space..." />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="accessNotes">Access notes</label>
              <textarea id="accessNotes" className={cn(textareaClass, "min-h-[70px]")} value={form.accessNotes} onChange={(event) => update("accessNotes", event.target.value)} placeholder="Gate code, escort required, parking, badge pickup..." />
            </div>
          </div>
        </section>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger">
            <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/portal/tickets" className="text-sm font-medium text-muted hover:text-ink">Cancel</Link>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60">
            <Icon name="send" size={15} />
            {busy ? "Submitting..." : "Submit service request"}
          </button>
        </div>
      </form>
    </div>
  );
}
