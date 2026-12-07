"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { isOpen, priorityTone, statusTone, vendorMap } from "@/lib/selectors";
import { cn, daysUntil, dueLabel, fmtDate, money, relativeTime , downloadPdf } from "@/lib/utils";
import type { Criticality, DeviceStatus } from "@/lib/types";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, Select, Tabs, Textarea, type Tone } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { WorkOrderModal } from "@/components/work-order-modal";
import { QrCode } from "@/components/qr";

const criticalityTone = (value: string): Tone => value === "High" ? "danger" : value === "Medium" ? "warn" : "neutral";

export default function AssetDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const { state, canWrite, updateDevice, addCalibration, notify, currentUser } = useStore();
  const device = state.devices.find((item) => item.id === id);
  const [tab, setTab] = useState("overview");
  const [woOpen, setWoOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [calOpen, setCalOpen] = useState(false);

  const vendors = useMemo(() => vendorMap(state), [state]);
  const site = state.sites.find((item) => item.id === device?.siteId);
  const orders = useMemo(() => state.workOrders.filter((wo) => wo.deviceId === id), [state.workOrders, id]);
  const calibrations = useMemo(() => state.calibrations.filter((cal) => cal.deviceId === id), [state.calibrations, id]);
  const pms = useMemo(() => state.pms.filter((pm) => pm.deviceId === id), [state.pms, id]);
  const docs = state.compliance.filter((doc) => doc.linkedDeviceId === id);
  const audit = state.audit.filter((event) => event.target === id || orders.some((wo) => wo.id === event.target)).slice(0, 8);
  const memberMap = useMemo(() => new Map(state.team.map((member) => [member.id, member])), [state.team]);

  const [editStatus, setEditStatus] = useState<DeviceStatus>(device?.status ?? "Operational");
  const [editDepartment, setEditDepartment] = useState(device?.department ?? "");
  const [editCriticality, setEditCriticality] = useState<Criticality>(device?.criticality ?? "High");
  const [editNextPm, setEditNextPm] = useState(device?.nextPm ?? "");
  const [editWarranty, setEditWarranty] = useState(device?.warrantyEnd ?? "");
  const [editNotes, setEditNotes] = useState(device?.notes ?? "");
  const [editFirmware, setEditFirmware] = useState(device?.firmware ?? "");

  const [calStandard, setCalStandard] = useState("Reference manometer / calibrated gauge");
  const [calBy, setCalBy] = useState(currentUser.name);
  const [calDate, setCalDate] = useState(new Date().toISOString().slice(0, 10));
  const [calNext, setCalNext] = useState("");
  const [calResult, setCalResult] = useState<"Pass" | "Fail" | "Adjusted">("Pass");
  const [calCert, setCalCert] = useState("");
  const [calNotes, setCalNotes] = useState("");

  if (!device) {
    return (
      <Card>
        <EmptyState icon="monitor" title="Asset not found" description="The device may have been removed from the registry." action={<Link href="/assets"><Button variant="primary">Back to assets</Button></Link>} />
      </Card>
    );
  }

  const openEdit = () => {
    setEditStatus(device.status);
    setEditDepartment(device.department);
    setEditCriticality(device.criticality);
    setEditNextPm(device.nextPm);
    setEditWarranty(device.warrantyEnd);
    setEditNotes(device.notes);
    setEditFirmware(device.firmware);
    setEditOpen(true);
  };

  const saveEdit = () => {
    updateDevice(device.id, {
      status: editStatus, department: editDepartment, criticality: editCriticality,
      nextPm: editNextPm, warrantyEnd: editWarranty, notes: editNotes, firmware: editFirmware
    });
    notify("Asset record updated", "success");
    setEditOpen(false);
  };

  const saveCalibration = () => {
    addCalibration({
      deviceId: device.id, standard: calStandard, performedBy: calBy, date: calDate,
      nextDue: calNext || fmtPlus365(), result: calResult, certificate: calCert || `CERT-${Date.now().toString().slice(-6)}`, notes: calNotes
    });
    setCalOpen(false);
    setCalNotes("");
  };

  const maintenanceCost = orders.reduce((sum, wo) => sum + wo.cost, 0);
  const nextPmDays = daysUntil(device.nextPm);
  const warrantyDays = daysUntil(device.warrantyEnd);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/assets" className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted transition hover:text-ink">
            <Icon name="chevronLeft" size={14} /> Asset registry
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(device.status)} dot>{device.status}</Badge>
            <Badge tone={criticalityTone(device.criticality)}>{device.criticality} criticality</Badge>
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{device.category}</span>
          </div>
          <h1 className="mt-2 text-[25px] font-semibold leading-tight tracking-[-0.03em] text-ink">{device.name}</h1>
          <p className="mt-1.5 text-[12px] text-muted">{device.tag} · {device.manufacturer} {device.model} · Serial {device.serial} · {site?.short} / {device.department}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button icon="qr" onClick={() => setQrOpen(true)}>QR label</Button>
          <Button icon="edit" onClick={openEdit} disabled={!canWrite}>Edit</Button>
          <Button variant="primary" icon="plus" onClick={() => setWoOpen(true)} disabled={!canWrite}>New work order</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Next preventive maintenance", value: fmtDate(device.nextPm), hint: dueLabel(device.nextPm), tone: nextPmDays < 0 ? "text-rose-600 dark:text-rose-400" : "text-ink", icon: "calendar" as IconName },
          { label: "Warranty", value: device.warrantyEnd ? (warrantyDays < 0 ? "Expired" : `${warrantyDays} days`) : "—", hint: fmtDate(device.warrantyEnd), tone: warrantyDays < 0 ? "text-rose-600 dark:text-rose-400" : "text-ink", icon: "shield" as IconName },
          { label: "Open work orders", value: String(orders.filter(isOpen).length), hint: `${orders.length} lifetime jobs`, tone: "text-ink", icon: "wrench" as IconName },
          { label: "Maintenance cost", value: money(maintenanceCost), hint: "recorded to date", tone: "text-ink", icon: "database" as IconName }
        ].map((item) => (
          <Card key={item.label} className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</span>
              <Icon name={item.icon} size={15} className="text-muted" />
            </div>
            <div className={cn("mt-2 text-[18px] font-semibold tracking-[-0.02em] tabular", item.tone)}>{item.value}</div>
            <div className="mt-0.5 text-[10px] text-muted">{item.hint}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <Card>
          <div className="px-4 pt-1 sm:px-5">
            <Tabs
              tabs={[
                { id: "overview", label: "Overview" },
                { id: "history", label: "Maintenance", count: orders.length },
                { id: "calibration", label: "Calibration", count: calibrations.length },
                { id: "documents", label: "Documents", count: docs.length }
              ]}
              value={tab}
              onChange={setTab}
              className="border-b-0"
            />
          </div>
          <div className="border-t border-line p-5">
            {tab === "overview" && (
              <div className="space-y-6">
                <div>
                  <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Device identity</div>
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                    {[
                      ["Manufacturer", device.manufacturer], ["Model", device.model], ["Serial number", device.serial],
                      ["Asset tag", device.tag], ["Firmware", device.firmware], ["Category", device.category],
                      ["Site", site?.short], ["Department", device.department], ["Commissioned", fmtDate(device.purchaseDate)],
                      ["Purchase value", money(device.purchaseValue)], ["Primary vendor", vendors.get(device.vendorId)?.name], ["Usage hours", `${device.usageHours.toLocaleString()} h`]
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted">{label}</dt>
                        <dd className="mt-1 text-[12px] font-medium text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    { label: "Warranty & AMC", value: device.amcEnd, note: vendors.get(device.vendorId)?.name ?? "", icon: "shieldCheck" as IconName, tone: daysUntil(device.amcEnd) < 0 ? "danger" : daysUntil(device.amcEnd) < 45 ? "warn" : "good" },
                    { label: "Last PM", value: device.lastPm ?? "Not recorded", note: device.lastPm ? dueLabel(device.lastPm) : "New asset", icon: "checkCircle" as IconName, tone: "good" },
                    { label: "Utilization", value: `${(device.usageHours / 120).toFixed(0)}%`, note: "vs. 120 h monthly capacity", icon: "activity" as IconName, tone: "info" }
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-line bg-raised/40 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted">{item.label}</span>
                        <Badge tone={item.tone as Tone}>{item.tone === "good" ? "Current" : item.tone === "warn" ? "Soon" : item.tone === "danger" ? "Expired" : "Active"}</Badge>
                      </div>
                      <div className="mt-2 text-[12.5px] font-semibold text-ink">{item.value}</div>
                      <div className="mt-0.5 text-[10px] text-muted">{item.note}</div>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Notes & access</div>
                  <p className="rounded-lg border border-line bg-raised/40 p-3.5 text-[12px] leading-relaxed text-muted">{device.notes || "No notes recorded for this asset."}</p>
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Device activity</div>
                    <Link href="/audit" className="text-[11px] font-semibold text-brand hover:underline">Full audit trail</Link>
                  </div>
                  <div className="relative space-y-3.5 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-line">
                    {(audit.length ? audit : state.audit.slice(0, 4)).map((event) => (
                      <div key={event.id} className="relative flex gap-3">
                        <span className="z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-raised text-muted ring-4 ring-surface"><Icon name={event.type === "complete" ? "check" : event.type === "create" ? "plus" : "edit"} size={12} /></span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11.5px] text-ink"><span className="font-semibold">{event.actor}</span> {event.action.toLowerCase()} <span className="font-semibold">{event.target}</span></div>
                          <div className="mt-0.5 text-[10px] text-muted">{event.detail}</div>
                          <div className="text-[9.5px] text-muted/70">{relativeTime(event.at)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "history" && (
              <div className="space-y-5">
                <div className="overflow-hidden rounded-lg border border-line">
                  <table className="w-full min-w-[600px] text-left">
                    <thead><tr className="border-b border-line bg-raised/60 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted"><th className="px-4 py-2">Work order</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Priority</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Owner</th><th className="px-4 py-2 text-right">Cost</th></tr></thead>
                    <tbody>
                      {orders.map((wo) => (
                        <tr key={wo.id} className="border-b border-line/70 last:border-0 hover:bg-raised/40">
                          <td className="px-4 py-2.5">
                            <Link href={`/work-orders/${wo.id}`} className="block text-[11.5px] font-semibold text-ink hover:text-brand">{wo.title}</Link>
                            <span className="text-[9.5px] text-muted">{wo.id} · {fmtDate(wo.createdAt, { month: "short", day: "numeric", year: "numeric" })}</span>
                          </td>
                          <td className="px-3 py-2.5 text-[10.5px] text-muted">{wo.type}</td>
                          <td className="px-3 py-2.5"><Badge tone={priorityTone(wo.priority)}>{wo.priority}</Badge></td>
                          <td className="px-3 py-2.5"><Badge tone={statusTone(wo.status)}>{wo.status}</Badge></td>
                          <td className="px-3 py-2.5 text-[10.5px] text-muted">{memberMap.get(wo.assigneeId)?.name}</td>
                          <td className="px-4 py-2.5 text-right text-[10.5px] tabular text-ink">{money(wo.cost)}</td>
                        </tr>
                      ))}
                      {orders.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-[11.5px] text-muted">No maintenance history yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
                <div>
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">PM schedule</div>
                  <div className="space-y-2">
                    {pms.map((pm) => (
                      <div key={pm.id} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3.5 py-3">
                        <div>
                          <div className="text-[11.5px] font-semibold text-ink">{pm.title}</div>
                          <div className="text-[10px] text-muted">{pm.frequency} · {pm.estimatedHours} h · {pm.assigneeId}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10.5px] font-medium text-ink">{fmtDate(pm.nextDue)}</div>
                          <div className={cn("text-[9.5px]", daysUntil(pm.nextDue) < 0 ? "text-rose-600" : "text-muted")}>{dueLabel(pm.nextDue)}</div>
                        </div>
                      </div>
                    ))}
                    {pms.length === 0 && <div className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-[11px] text-muted">No PM schedule attached.</div>}
                  </div>
                </div>
              </div>
            )}

            {tab === "calibration" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11.5px] text-muted">NIST-traceable calibration and verification records for this asset.</p>
                  <Button size="sm" icon="plus" onClick={() => setCalOpen(true)} disabled={!canWrite}>Log calibration</Button>
                </div>
                <div className="overflow-hidden rounded-lg border border-line">
                  <table className="w-full min-w-[560px] text-left">
                    <thead><tr className="border-b border-line bg-raised/60 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted"><th className="px-4 py-2">Date</th><th className="px-3 py-2">Standard</th><th className="px-3 py-2">Performed by</th><th className="px-3 py-2">Result</th><th className="px-3 py-2">Next due</th><th className="px-4 py-2 text-right">Certificate</th></tr></thead>
                    <tbody>
                      {calibrations.map((cal) => (
                        <tr key={cal.id} className="border-b border-line/70 last:border-0">
                          <td className="px-4 py-2.5 text-[10.5px] text-ink">{fmtDate(cal.date)}</td>
                          <td className="px-3 py-2.5 text-[10.5px] text-muted">{cal.standard}</td>
                          <td className="px-3 py-2.5 text-[10.5px] text-muted">{cal.performedBy}</td>
                          <td className="px-3 py-2.5"><Badge tone={cal.result === "Pass" ? "good" : cal.result === "Adjusted" ? "info" : "danger"}>{cal.result}</Badge></td>
                          <td className={cn("px-3 py-2.5 text-[10.5px]", daysUntil(cal.nextDue) < 0 ? "font-semibold text-rose-600" : "text-muted")}>{fmtDate(cal.nextDue)}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-[9.5px] text-muted">{cal.certificate}</td>
                        </tr>
                      ))}
                      {calibrations.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-[11.5px] text-muted">No calibration records. Log the first verification.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "documents" && (
              <div className="space-y-4">
                <div className="rounded-lg border border-dashed border-line bg-raised/40 p-6 text-center">
                  <Icon name="upload" size={22} className="mx-auto text-muted" />
                  <div className="mt-2 text-[12px] font-semibold text-ink">Drop OEM manuals, service reports, or certificates</div>
                  <div className="mt-1 text-[10.5px] text-muted">PDF, DOCX, or images up to 25 MB · versioned and audit-logged</div>
                  <Button size="sm" className="mt-3" onClick={() => notify("Document upload opened", "info")}>Choose file</Button>
                </div>
                <div className="divide-y divide-line rounded-lg border border-line">
                  {[
                    ...docs.map((doc) => ({ name: `${doc.name}.pdf`, meta: `${doc.category} · ${doc.version}`, tone: statusTone(doc.status) })),
                    { name: "OEM operator manual.pdf", meta: "Manual · 8.4 MB", tone: "neutral" as Tone },
                    { name: "Installation report.pdf", meta: "Service report · 1.2 MB", tone: "good" as Tone }
                  ].map((file) => (
                    <div key={file.name} className="flex items-center gap-3 px-4 py-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-raised text-muted"><Icon name="fileText" size={15} /></span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11.5px] font-medium text-ink">{file.name}</div>
                        <div className="text-[10px] text-muted">{file.meta}</div>
                      </div>
                      <Badge tone={file.tone}>{file.tone === "good" ? "Current" : "Filed"}</Badge>
                      <button onClick={() => notify("Download started", "info")} className="text-muted hover:text-brand"><Icon name="download" size={14} /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Asset label" subtitle="Scan to open this record" action={<button onClick={() => setQrOpen(true)} className="text-[11px] font-semibold text-brand hover:underline">Enlarge</button>} />
            <div className="flex flex-col items-center px-5 py-5">
              <QrCode value={`${device.tag}|${device.serial}|${device.id}`} size={156} />
              <div className="mt-3 text-center">
                <div className="text-[12px] font-semibold text-ink">{device.tag}</div>
                <div className="text-[10px] text-muted">{device.name}</div>
                <div className="mt-1 font-mono text-[9px] text-muted">{device.serial}</div>
              </div>
              <Button size="sm" icon="download" className="mt-3 w-full" onClick={async () => { try { await downloadPdf("asset-label", (device.tag||"asset")+"-label.pdf", { id: device.id }); notify("Asset label PDF downloaded","success"); } catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}>Download label (PDF)</Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Service coverage" />
            <div className="space-y-3 px-5 py-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted">Primary vendor</span>
                <span className="text-[11px] font-semibold text-ink">{vendors.get(device.vendorId)?.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted">Contract</span>
                <span className="text-[11px] font-semibold text-ink">{state.contracts.find((contract) => contract.id === device.contractId)?.title.split("—")[0] ?? "None"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted">AMC expires</span>
                <Badge tone={daysUntil(device.amcEnd) < 0 ? "danger" : daysUntil(device.amcEnd) < 45 ? "warn" : "good"}>{fmtDate(device.amcEnd)}</Badge>
              </div>
              <div className="border-t border-line pt-3">
                <div className="mb-1 flex items-center justify-between text-[10px]"><span className="text-muted">Usage hours</span><span className="font-semibold text-ink">{device.usageHours.toLocaleString()} h</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (device.usageHours / 12000) * 100)}%` }} /></div>
                <div className="mt-1 text-[9.5px] text-muted">End-of-life review at 12,000 hours</div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Quick actions" />
            <div className="grid grid-cols-1 gap-1.5 p-3">
              {[
                { label: "Create work order", icon: "wrench" as IconName, action: () => setWoOpen(true) },
                { label: "Log calibration", icon: "target" as IconName, action: () => setCalOpen(true) },
                { label: "Schedule preventive maintenance", icon: "calendar" as IconName, action: () => notify("PM scheduler opened", "info") },
                { label: "Report a fault", icon: "alert" as IconName, action: () => notify("Fault intake opened", "info") }
              ].map((item) => (
                <button key={item.label} onClick={item.action} disabled={!canWrite} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[11.5px] font-medium text-ink transition hover:bg-raised disabled:opacity-50">
                  <Icon name={item.icon} size={15} className="text-muted" /> {item.label}
                  <Icon name="chevronRight" size={12} className="ml-auto text-muted" />
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <WorkOrderModal open={woOpen} onClose={() => setWoOpen(false)} device={device} />

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={`Edit ${device.tag}`} subtitle="Changes are versioned in the asset history file." size="md"
        footer={<><Button onClick={() => setEditOpen(false)}>Cancel</Button><Button variant="primary" onClick={saveEdit}>Save asset</Button></>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Status"><Select value={editStatus} onChange={(event) => setEditStatus(event.target.value as DeviceStatus)}>{["Operational", "In Maintenance", "Fault", "Retired"].map((item) => <option key={item}>{item}</option>)}</Select></Field>
          <Field label="Criticality"><Select value={editCriticality} onChange={(event) => setEditCriticality(event.target.value as Criticality)}>{["High", "Medium", "Low"].map((item) => <option key={item}>{item}</option>)}</Select></Field>
          <Field label="Department"><Input value={editDepartment} onChange={(event) => setEditDepartment(event.target.value)} /></Field>
          <Field label="Firmware"><Input value={editFirmware} onChange={(event) => setEditFirmware(event.target.value)} /></Field>
          <Field label="Next PM"><Input type="date" value={editNextPm} onChange={(event) => setEditNextPm(event.target.value)} /></Field>
          <Field label="Warranty end"><Input type="date" value={editWarranty} onChange={(event) => setEditWarranty(event.target.value)} /></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={editNotes} onChange={(event) => setEditNotes(event.target.value)} /></Field>
        </div>
      </Modal>

      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="Asset QR label" subtitle={`${device.tag} · ${device.name}`} size="sm"
        footer={<><Button onClick={() => setQrOpen(false)}>Close</Button><Button variant="primary" icon="download" onClick={async () => { try { await downloadPdf("asset-label", (device.tag||"asset")+"-label.pdf", { id: device.id }); notify("Asset label PDF downloaded","success"); } catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}>Download PDF</Button></>}>
        <div className="flex flex-col items-center gap-4 rounded-xl border border-line bg-raised/40 p-6">
          <QrCode value={`${device.tag}|${device.serial}|${device.id}`} size={220} />
          <div className="text-center">
            <div className="text-[14px] font-semibold text-ink">{device.tag}</div>
            <div className="text-[11px] text-muted">{device.manufacturer} {device.model}</div>
            <div className="mt-1 font-mono text-[9.5px] text-muted">{device.serial}</div>
          </div>
          <div className="text-center text-[10px] text-muted">Optra Maintenance · Maintenance Engineering</div>
        </div>
      </Modal>

      <Modal open={calOpen} onClose={() => setCalOpen(false)} title="Log calibration" subtitle={`${device.tag} · ${device.name}`} size="md"
        footer={<><Button onClick={() => setCalOpen(false)}>Cancel</Button><Button variant="primary" onClick={saveCalibration}>Save record</Button></>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Reference standard" className="sm:col-span-2"><Input value={calStandard} onChange={(event) => setCalStandard(event.target.value)} /></Field>
          <Field label="Performed by"><Select value={calBy} onChange={(event) => setCalBy(event.target.value)}>{state.team.map((member) => <option key={member.id}>{member.name}</option>)}</Select></Field>
          <Field label="Date"><Input type="date" value={calDate} onChange={(event) => setCalDate(event.target.value)} /></Field>
          <Field label="Next due"><Input type="date" value={calNext} onChange={(event) => setCalNext(event.target.value)} /></Field>
          <Field label="Result"><Select value={calResult} onChange={(event) => setCalResult(event.target.value as "Pass" | "Fail" | "Adjusted")}>{["Pass", "Adjusted", "Fail"].map((item) => <option key={item}>{item}</option>)}</Select></Field>
          <Field label="Certificate number" className="sm:col-span-2"><Input value={calCert} onChange={(event) => setCalCert(event.target.value)} placeholder="Auto-generated if blank" /></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={calNotes} onChange={(event) => setCalNotes(event.target.value)} /></Field>
        </div>
      </Modal>
    </div>
  );
}

function fmtPlus365(): string {
  const date = new Date();
  date.setDate(date.getDate() + 365);
  return date.toISOString().slice(0, 10);
}
