"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deviceMap, memberMap, partMap, priorityTone, slaHoursLeft, statusTone } from "@/lib/selectors";
import { cn, dueLabel, downloadPdf, fmtDate, fmtDateTime, money, relativeTime } from "@/lib/utils";
import type { WOPriority, WOStatus } from "@/lib/types";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, Progress, Select, Tabs, Textarea } from "@/components/ui";
import { Icon } from "@/components/icons";

const STATUS_FLOW: WOStatus[] = ["Open", "In Progress", "Completed"];

function EditModal({ open, onClose, id }: { open: boolean; onClose: () => void; id: string }) {
  const { state, updateWorkOrder, notify } = useStore();
  const wo = state.workOrders.find((item) => item.id === id);
  const [title, setTitle] = useState(wo?.title ?? "");
  const [priority, setPriority] = useState<WOPriority>(wo?.priority ?? "Medium");
  const [assigneeId, setAssigneeId] = useState(wo?.assigneeId ?? "");
  const [dueAt, setDueAt] = useState(wo?.dueAt ?? "");
  const [slaHours, setSlaHours] = useState(wo?.slaHours ?? 48);
  const [description, setDescription] = useState(wo?.description ?? "");
  const [laborHours, setLaborHours] = useState(wo?.laborHours ?? 0);
  const [cost, setCost] = useState(wo?.cost ?? 0);

  useEffect(() => {
    if (!open || !wo) return;
    setTitle(wo.title); setPriority(wo.priority); setAssigneeId(wo.assigneeId); setDueAt(wo.dueAt);
    setSlaHours(wo.slaHours); setDescription(wo.description); setLaborHours(wo.laborHours); setCost(wo.cost);
  }, [open, wo]);

  if (!wo) return null;

  const save = () => {
    updateWorkOrder(id, { title, priority, assigneeId, dueAt, slaHours, description, laborHours, cost });
    notify("Work order updated", "success");
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Edit ${id}`} subtitle="Changes are signed into the audit trail." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save changes</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2"><Input value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
        <Field label="Priority">
          <Select value={priority} onChange={(event) => setPriority(event.target.value as WOPriority)}>
            {["Critical", "High", "Medium", "Low"].map((item) => <option key={item}>{item}</option>)}
          </Select>
        </Field>
        <Field label="Assignee">
          <Select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
            {state.team.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
          </Select>
        </Field>
        <Field label="Due date"><Input type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} /></Field>
        <Field label="SLA target (hours)"><Input type="number" value={slaHours} onChange={(event) => setSlaHours(Number(event.target.value))} /></Field>
        <Field label="Labor hours"><Input type="number" step="0.5" value={laborHours} onChange={(event) => setLaborHours(Number(event.target.value))} /></Field>
        <Field label="Recorded cost (USD)"><Input type="number" value={cost} onChange={(event) => setCost(Number(event.target.value))} /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export default function WorkOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const router = useRouter();
  const { state, canWrite, updateWorkOrder, completeWorkOrder, deleteWorkOrder, notify, currentUser } = useStore();
  const wo = state.workOrders.find((item) => item.id === id);
  const devices = useMemo(() => deviceMap(state), [state]);
  const members = useMemo(() => memberMap(state), [state]);
  const parts = useMemo(() => partMap(state), [state]);
  const [tab, setTab] = useState("overview");
  const [signOpen, setSignOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [signature, setSignature] = useState(currentUser.name);
  const [confirmSign, setConfirmSign] = useState(false);
  const [newChecklist, setNewChecklist] = useState("");

  if (!wo) {
    return (
      <Card>
        <EmptyState icon="wrench" title="Work order not found" description="It may have been deleted or the link is incorrect." action={<Link href="/work-orders"><Button variant="primary">Back to work orders</Button></Link>} />
      </Card>
    );
  }

  const device = devices.get(wo.deviceId);
  const owner = members.get(wo.assigneeId);
  const done = wo.checklist.filter((item) => item.done).length;
  const checklistPct = wo.checklist.length ? (done / wo.checklist.length) * 100 : 0;
  const left = slaHoursLeft(wo);
  const isClosed = wo.status === "Completed" || wo.status === "Cancelled";
  const audit = state.audit.filter((event) => event.target === wo.id || event.target === wo.deviceId).slice(0, 7);
  const partsCost = wo.parts.reduce((sum, item) => sum + (parts.get(item.partId)?.unitCost ?? 0) * item.qty, 0);
  const stepIndex = wo.status === "Completed" ? 2 : wo.status === "In Progress" ? 1 : 0;

  const toggleChecklist = (itemId: string) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    updateWorkOrder(wo.id, { checklist: wo.checklist.map((item) => (item.id === itemId ? { ...item, done: !item.done } : item)) });
  };

  const addChecklist = () => {
    if (!newChecklist.trim()) return;
    updateWorkOrder(wo.id, { checklist: [...wo.checklist, { id: `c${Date.now()}`, label: newChecklist.trim(), done: false }] });
    setNewChecklist("");
  };

  const setStatus = (status: WOStatus) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (status === "Completed") { setSignOpen(true); return; }
    updateWorkOrder(wo.id, { status });
  };

  const submitSignature = () => {
    if (!confirmSign || !signature.trim()) return notify("Confirm the sign-off statement to continue", "warning");
    completeWorkOrder(wo.id, signature.trim());
    setSignOpen(false);
    setConfirmSign(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/work-orders" className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted transition hover:text-ink">
            <Icon name="chevronLeft" size={14} /> Work orders
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(wo.status)} dot>{wo.status}</Badge>
            <Badge tone={priorityTone(wo.priority)}>{wo.priority} priority</Badge>
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{wo.type}</span>
          </div>
          <h1 className="mt-2 max-w-3xl text-[25px] font-semibold leading-tight tracking-[-0.03em] text-ink">{wo.title}</h1>
          <p className="mt-1.5 text-[12px] text-muted">{wo.id} · Created {fmtDateTime(wo.createdAt)} by {audit[audit.length - 1]?.actor ?? "System"} · {device?.tag}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button icon="download" onClick={async () => { try { await downloadPdf("work-order", `${wo.id}-service-report.pdf`, { id: wo.id }); notify("Service report downloaded", "success"); } catch (e: any) { notify(e?.message || "Could not generate PDF", "error"); } }}>Export PDF</Button>
          <Button icon="edit" onClick={() => setEditOpen(true)} disabled={!canWrite}>Edit</Button>
          {!isClosed && (
            <Button variant="primary" icon="check" onClick={() => setStatus("Completed")} disabled={!canWrite}>Complete & sign</Button>
          )}
          <Button variant="ghost" icon="trash" onClick={() => setDeleteOpen(true)} disabled={!canWrite} className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-400/10" />
        </div>
      </div>

      {left < 0 && !isClosed && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-[12px] dark:border-rose-400/20 dark:bg-rose-400/[0.08]">
          <Icon name="alert" size={17} className="text-rose-600 dark:text-rose-400" />
          <span className="font-semibold text-rose-800 dark:text-rose-200">SLA breach: {Math.abs(Math.round(left))} hours past the {wo.slaHours}-hour target.</span>
          <span className="text-rose-700/80 dark:text-rose-300/80">Escalate to the maintenance manager and document the service impact.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                {STATUS_FLOW.map((step, index) => (
                  <div key={step} className="flex items-center gap-2.5">
                    <div className="flex items-center gap-2">
                      <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ring-1 ring-inset",
                        index < stepIndex ? "bg-emerald-500 text-white ring-emerald-500" :
                        index === stepIndex ? "bg-brand text-white ring-brand" :
                        "bg-raised text-muted ring-line"
                      )}>
                        {index < stepIndex ? <Icon name="check" size={12} /> : index + 1}
                      </span>
                      <span className={cn("text-[11.5px] font-semibold", index <= stepIndex ? "text-ink" : "text-muted")}>{step}</span>
                    </div>
                    {index < STATUS_FLOW.length - 1 && <span className={cn("h-px w-8", index < stepIndex ? "bg-emerald-400" : "bg-line")} />}
                  </div>
                ))}
                {wo.status === "On Hold" && <Badge tone="warn">On hold</Badge>}
              </div>
              <div className="flex flex-wrap gap-2">
                {!isClosed && wo.status === "Open" && <Button size="sm" icon="play" onClick={() => setStatus("In Progress")} disabled={!canWrite}>Start work</Button>}
                {!isClosed && wo.status === "In Progress" && <Button size="sm" variant="secondary" icon="pause" onClick={() => setStatus("On Hold")} disabled={!canWrite}>Hold</Button>}
                {!isClosed && wo.status === "On Hold" && <Button size="sm" variant="secondary" icon="play" onClick={() => setStatus("In Progress")} disabled={!canWrite}>Resume</Button>}
                {!isClosed && <Button size="sm" variant="secondary" icon="check" onClick={() => setStatus("Completed")} disabled={!canWrite}>Sign off</Button>}
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Progress value={checklistPct} tone={checklistPct === 100 ? "good" : "info"} className="flex-1" />
              <span className="text-[10.5px] font-semibold tabular text-muted">{done}/{wo.checklist.length} tasks</span>
            </div>
          </Card>

          <Card>
            <div className="px-4 pt-1 sm:px-5">
              <Tabs
                tabs={[
                  { id: "overview", label: "Overview" },
                  { id: "checklist", label: "Checklist", count: wo.checklist.length },
                  { id: "parts", label: "Parts & cost", count: wo.parts.length },
                  { id: "activity", label: "Activity", count: audit.length }
                ]}
                value={tab}
                onChange={setTab}
                className="border-b-0"
              />
            </div>
            <div className="border-t border-line p-5">
              {tab === "overview" && (
                <div className="space-y-5">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Reported issue</div>
                    <p className="mt-2 text-[13px] leading-relaxed text-ink">{wo.description}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-4 sm:grid-cols-4">
                    {[
                      { label: "Device", value: device?.name, sub: device?.tag },
                      { label: "Location", value: device?.department, sub: state.sites.find((site) => site.id === device?.siteId)?.short },
                      { label: "Downtime", value: `${wo.downtimeHours} h`, sub: "service hours lost" },
                      { label: "SLA target", value: `${wo.slaHours} h`, sub: left < 0 ? `${Math.abs(Math.round(left))}h over` : `${Math.round(left)}h remaining` }
                    ].map((item) => (
                      <div key={item.label}>
                        <div className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</div>
                        <div className="mt-1 text-[12.5px] font-semibold text-ink">{item.value ?? "—"}</div>
                        <div className="text-[10px] text-muted">{item.sub ?? ""}</div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-line bg-raised/50 p-4">
                    <div className="flex items-center gap-2 text-[12px] font-semibold text-ink"><Icon name="shieldCheck" size={15} className="text-brand" /> Regulatory handling</div>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                      This job is recorded against the device history file. Keep OEM service reports, calibration evidence, and service acceptance signatures attached before closing. Electronic sign-off is retained for 10 years under the company&apos;s ISO 13485 records policy.
                    </p>
                  </div>
                </div>
              )}

              {tab === "checklist" && (
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <div className="text-[11.5px] text-muted">{done} of {wo.checklist.length} complete</div>
                    <Badge tone={checklistPct === 100 ? "good" : "info"}>{Math.round(checklistPct)}%</Badge>
                  </div>
                  <div className="space-y-1.5">
                    {wo.checklist.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => toggleChecklist(item.id)}
                        disabled={!canWrite}
                        className={cn("flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition",
                          item.done ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-400/20 dark:bg-emerald-400/[0.06]" : "border-line hover:bg-raised"
                        )}
                      >
                        <span className={cn("flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border", item.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-line bg-surface")}>
                          {item.done && <Icon name="check" size={11} />}
                        </span>
                        <span className={cn("text-[12.5px]", item.done ? "text-muted line-through" : "text-ink")}>{item.label}</span>
                      </button>
                    ))}
                  </div>
                  {canWrite && !isClosed && (
                    <div className="mt-3 flex gap-2">
                      <Input value={newChecklist} onChange={(event) => setNewChecklist(event.target.value)} placeholder="Add a checklist item…" onKeyDown={(event) => { if (event.key === "Enter") addChecklist(); }} />
                      <Button icon="plus" onClick={addChecklist}>Add</Button>
                    </div>
                  )}
                </div>
              )}

              {tab === "parts" && (
                <div className="space-y-5">
                  <div className="overflow-hidden rounded-lg border border-line">
                    <table className="w-full text-left">
                      <thead><tr className="border-b border-line bg-raised/60 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted"><th className="px-4 py-2">Part</th><th className="px-3 py-2">SKU</th><th className="px-3 py-2 text-center">Qty</th><th className="px-4 py-2 text-right">Cost</th></tr></thead>
                      <tbody>
                        {wo.parts.map((line) => {
                          const part = parts.get(line.partId);
                          return (
                            <tr key={line.partId} className="border-b border-line/70 last:border-0">
                              <td className="px-4 py-2.5 text-[12px] font-medium text-ink">{part?.name ?? line.partId}</td>
                              <td className="px-3 py-2.5 text-[10.5px] text-muted">{part?.sku}</td>
                              <td className="px-3 py-2.5 text-center text-[11.5px] tabular text-ink">{line.qty}</td>
                              <td className="px-4 py-2.5 text-right text-[11.5px] tabular text-ink">{money((part?.unitCost ?? 0) * line.qty)}</td>
                            </tr>
                          );
                        })}
                        {wo.parts.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-[11.5px] text-muted">No parts consumed on this work order.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      { label: "Labor", value: money(Math.max(0, wo.cost - partsCost)) },
                      { label: "Parts", value: money(partsCost) },
                      { label: "Total recorded", value: money(wo.cost) }
                    ].map((item, index) => (
                      <div key={item.label} className={cn("rounded-lg border px-4 py-3", index === 2 ? "border-brand/25 bg-brand-50/50 dark:border-brand-500/20 dark:bg-brand-500/[0.06]" : "border-line bg-raised/40")}>
                        <div className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</div>
                        <div className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-ink">{item.value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] text-muted">
                    <span>Labor logged: <strong className="text-ink">{wo.laborHours} hours</strong></span>
                    <span>Downtime: <strong className="text-ink">{wo.downtimeHours} hours</strong></span>
                  </div>
                </div>
              )}

              {tab === "activity" && (
                <div className="relative space-y-4 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-line">
                  {(audit.length ? audit : state.audit.slice(0, 4)).map((event) => (
                    <div key={event.id} className="relative flex gap-3">
                      <span className="z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-raised text-muted ring-4 ring-surface">
                        <Icon name={event.type === "complete" ? "check" : event.type === "create" ? "plus" : "edit"} size={12} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] text-ink"><span className="font-semibold">{event.actor}</span> {event.action.toLowerCase()} <span className="font-semibold">{event.target}</span></div>
                        <div className="mt-0.5 text-[10.5px] text-muted">{event.detail}</div>
                        <div className="mt-0.5 text-[9.5px] text-muted/70">{relativeTime(event.at)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Asset" action={<Link href={`/assets/${wo.deviceId}`} className="text-[11px] font-semibold text-brand hover:underline">Open</Link>} />
            <div className="px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand dark:bg-brand-500/10 dark:text-brand-100"><Icon name="monitor" size={19} /></span>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold leading-snug text-ink">{device?.name}</div>
                  <div className="mt-0.5 text-[10.5px] text-muted">{device?.manufacturer} · {device?.model}</div>
                  <div className="mt-1.5"><Badge tone={statusTone(device?.status ?? "Operational")} dot>{device?.status}</Badge></div>
                </div>
              </div>
              <dl className="mt-4 space-y-2.5 border-t border-line pt-3 text-[11.5px]">
                {[
                  ["Asset tag", device?.tag],
                  ["Serial", device?.serial],
                  ["Department", device?.department],
                  ["Next PM", device ? dueLabel(device.nextPm) : "—"]
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <dt className="text-muted">{label}</dt>
                    <dd className="text-right font-medium text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>

          <Card>
            <CardHeader title="Assignment & SLA" />
            <div className="space-y-3.5 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand dark:bg-brand-500/10 dark:text-brand-100">{owner?.initials}</span>
                <div>
                  <div className="text-[12px] font-semibold text-ink">{owner?.name}</div>
                  <div className="text-[10px] text-muted">{owner?.role}</div>
                </div>
              </div>
              <div className="space-y-2.5 border-t border-line pt-3 text-[11.5px]">
                <div className="flex justify-between"><span className="text-muted">Created</span><span className="font-medium text-ink">{fmtDateTime(wo.createdAt)}</span></div>
                <div className="flex justify-between"><span className="text-muted">Due</span><span className="font-medium text-ink">{fmtDate(wo.dueAt)}</span></div>
                <div className="flex justify-between"><span className="text-muted">SLA target</span><span className="font-medium text-ink">{wo.slaHours} hours</span></div>
                <div className="flex justify-between"><span className="text-muted">SLA status</span><Badge tone={isClosed ? "good" : left < 0 ? "danger" : left < 8 ? "warn" : "good"}>{isClosed ? "Closed" : left < 0 ? `${Math.abs(Math.round(left))}h over` : `${Math.round(left)}h left`}</Badge></div>
                {wo.completedAt && <div className="flex justify-between"><span className="text-muted">Completed</span><span className="font-medium text-ink">{fmtDate(wo.completedAt)}</span></div>}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Sign-off" subtitle={wo.signedBy ? "Electronically signed" : "Pending technician signature"} />
            <div className="px-5 py-4">
              {wo.signedBy ? (
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300"><Icon name="shieldCheck" size={17} /></span>
                  <div>
                    <div className="text-[12px] font-semibold text-ink">{wo.signedBy}</div>
                    <div className="text-[10.5px] text-muted">Signed {wo.completedAt ? fmtDateTime(wo.completedAt) : ""}</div>
                    <div className="mt-2 rounded border border-line bg-raised/60 px-2 py-1 font-mono text-[9px] text-muted">HASH · {wo.id.replace(/\D/g, "")}A9F2C</div>
                  </div>
                </div>
              ) : (
                <div className="text-[11.5px] leading-relaxed text-muted">
                  Completion requires an electronic signature with the statement below. Signatures are immutable in the audit trail.
                  <Button variant="primary" className="mt-3 w-full" icon="edit" onClick={() => setSignOpen(true)} disabled={!canWrite}>Sign off work order</Button>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Attachments" subtitle="OEM reports & evidence" action={<button onClick={() => notify("Attachment upload opened", "info")} className="text-[11px] font-semibold text-brand hover:underline">Upload</button>} />
            <div className="divide-y divide-line/70">
              {[
                { name: "OEM service report.pdf", size: "412 KB" },
                { name: "Calibration evidence.pdf", size: "238 KB" },
                { name: "Service acceptance.pdf", size: "96 KB" }
              ].map((file) => (
                <div key={file.name} className="flex items-center gap-2.5 px-5 py-2.5">
                  <Icon name="fileText" size={15} className="text-muted" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-medium text-ink">{file.name}</div>
                    <div className="text-[9.5px] text-muted">{file.size}</div>
                  </div>
                  <button onClick={() => notify("Download started", "info")} className="text-muted hover:text-brand"><Icon name="download" size={14} /></button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={signOpen}
        onClose={() => setSignOpen(false)}
        title="Electronically sign off"
        subtitle={`${wo.id} · ${device?.name}`}
        size="sm"
        footer={<><Button onClick={() => setSignOpen(false)}>Cancel</Button><Button variant="primary" icon="shieldCheck" onClick={submitSignature}>Sign & complete</Button></>}
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-raised/60 p-3.5 text-[11.5px] leading-relaxed text-muted">
            I confirm that the maintenance task is complete, the device has been verified against its acceptance criteria, and all consumed parts have been recorded.
          </div>
          <Field label="Technician name" required>
            <Input value={signature} onChange={(event) => setSignature(event.target.value)} />
          </Field>
          <label className="flex items-start gap-2.5 text-[11.5px] text-ink">
            <input type="checkbox" checked={confirmSign} onChange={(event) => setConfirmSign(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-line accent-[#0E7C86]" />
            I agree that this electronic signature is the legally binding equivalent of my handwritten signature.
          </label>
        </div>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={`Delete ${wo.id}?`}
        subtitle="This removes the work order from the active queue. The audit entry is retained."
        size="sm"
        footer={<><Button onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="danger" icon="trash" onClick={() => { deleteWorkOrder(wo.id); router.push("/work-orders"); }}>Delete</Button></>}
      >
        <p className="text-[12.5px] leading-relaxed text-muted">Delete “{wo.title}”? This action cannot be undone from the workspace.</p>
      </Modal>

      <EditModal open={editOpen} onClose={() => setEditOpen(false)} id={wo.id} />
    </div>
  );
}
