"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deviceMap, siteMap } from "@/lib/selectors";
import type { Ticket } from "@/lib/types";
import { cn, downloadCsv, fmtDateTime, relativeTime , downloadPdf } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, Drawer, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, Tabs, Textarea } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { Donut } from "@/components/charts";

const STATUSES: Ticket["status"][] = ["New", "Triaged", "Converted", "Closed"];
const SEVERITIES: Ticket["severity"][] = ["Critical", "High", "Medium", "Low"];

function severityTone(severity: Ticket["severity"]): "danger" | "warn" | "info" | "neutral" {
  return severity === "Critical" ? "danger" : severity === "High" ? "warn" : severity === "Medium" ? "info" : "neutral";
}

function statusTone(status: Ticket["status"]): "warn" | "info" | "good" | "neutral" {
  return status === "New" ? "warn" : status === "Triaged" ? "info" : status === "Converted" ? "good" : "neutral";
}

function IntakeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, addTicket, notify, canWrite } = useStore();
  const [deviceId, setDeviceId] = useState(state.devices[0]?.id ?? "");
  const [reportedBy, setReportedBy] = useState("");
  const [issue, setIssue] = useState("");
  const [severity, setSeverity] = useState<Ticket["severity"]>("Medium");
  const [dispatch, setDispatch] = useState(true);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!issue.trim() || !deviceId) return notify("Select a device and describe the issue", "warning");
    const id = await addTicket({
      deviceId,
      reportedBy: reportedBy.trim() || "Service staff",
      createdAt: new Date().toISOString(),
      issue: issue.trim(),
      severity,
      status: severity === "Critical" ? "Triaged" : "New"
    });
    if (!id) return;
    onClose();
    setIssue(""); setReportedBy("");
    if (dispatch && severity === "Critical") notify(`${id} triaged for immediate dispatch`, "warning");
  };

  return (
    <Modal open={open} onClose={onClose} title="Report a fault" subtitle="Fault intake with severity triage and one-click dispatch." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="send" onClick={submit}>Submit fault</Button></>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Device" required className="sm:col-span-2">
          <Select value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
            {state.devices.filter((device) => device.status !== "Retired").map((device) => <option key={device.id} value={device.id}>{device.tag} · {device.name} · {device.department}</option>)}
          </Select>
        </Field>
        <Field label="Reported by"><Input value={reportedBy} onChange={(event) => setReportedBy(event.target.value)} placeholder="Name / role of reporter" /></Field>
        <Field label="Severity">
          <Select value={severity} onChange={(event) => setSeverity(event.target.value as Ticket["severity"])}>{SEVERITIES.map((item) => <option key={item}>{item}</option>)}</Select>
        </Field>
        <Field label="What happened?" required className="sm:col-span-2">
          <Textarea value={issue} onChange={(event) => setIssue(event.target.value)} placeholder="Describe the symptom, when it started, and any production impact…" className="min-h-[110px]" />
        </Field>
        <label className="flex items-start gap-3 rounded-xl border border-line bg-raised/40 p-3 sm:col-span-2">
          <input type="checkbox" checked={dispatch} onChange={(event) => setDispatch(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand/20" />
          <span>
            <span className="block text-[11.5px] font-semibold text-ink">Auto-triage critical faults</span>
            <span className="block text-[10px] text-muted">Critical reports are triaged immediately and flagged for the next available technician.</span>
          </span>
        </label>
      </form>
    </Modal>
  );
}

export default function FaultsPage() {
  const { state, notify, canWrite, updateTicket, convertTicket } = useStore();
  const router = useRouter();
  const [tab, setTab] = useState("inbox");
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [selected, setSelected] = useState<Ticket | null>(null);

  const devices = useMemo(() => deviceMap(state), [state]);
  const sites = useMemo(() => siteMap(state), [state]);
  const siteId = state.settings.activeSite;

  const scoped = useMemo(() => state.tickets.filter((ticket) => {
    if (siteId === "all") return true;
    return devices.get(ticket.deviceId ?? "")?.siteId === siteId;
  }), [state.tickets, devices, siteId]);

  const open = scoped.filter((ticket) => ticket.status === "New" || ticket.status === "Triaged");
  const critical = scoped.filter((ticket) => ticket.severity === "Critical" && ticket.status !== "Closed");
  const converted = scoped.filter((ticket) => ticket.status === "Converted");
  const closed = scoped.filter((ticket) => ticket.status === "Closed");

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return scoped.filter((ticket) => {
      const device = devices.get(ticket.deviceId ?? "");
      const matchText = !text || `${ticket.id} ${ticket.issue} ${ticket.reportedBy} ${device?.name ?? ""} ${device?.tag ?? ""}`.toLowerCase().includes(text);
      const matchSeverity = severity === "all" || ticket.severity === severity;
      const matchStatus = status === "all" || ticket.status === status;
      return matchText && matchSeverity && matchStatus;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [scoped, query, severity, status, devices]);

  const exportCsv = () => {
    downloadCsv("optra-fault-reports.csv",
      ["Ticket", "Device", "Tag", "Site", "Reported by", "Created", "Issue", "Severity", "Status", "Work order"],
      filtered.map((ticket) => {
        const device = devices.get(ticket.deviceId ?? "");
        return [ticket.id, device?.name ?? "", device?.tag ?? "", sites.get(device?.siteId ?? "")?.short ?? "", ticket.reportedBy, ticket.createdAt, ticket.issue, ticket.severity, ticket.status, ticket.workOrderId ?? ""];
      })
    );
    notify("Fault report register exported", "info");
  };

  const dispatch = async (ticket: Ticket) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    const woId = await convertTicket(ticket.id);
    setSelected(null);
    if (woId) router.push(`/work-orders/${woId}`);
  };

  const triage = async (ticket: Ticket) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    const updated = await updateTicket(ticket.id, { status: "Triaged" });
    if (updated) notify(`${ticket.id} marked triaged`, "info");
  };

  const close = async (ticket: Ticket) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    const updated = await updateTicket(ticket.id, { status: "Closed" });
    if (updated) notify(`${ticket.id} closed`, "success");
  };

  const severityCounts = SEVERITIES.map((item) => ({ label: item, value: scoped.filter((ticket) => ticket.severity === item).length, color: item === "Critical" ? "#D93A4A" : item === "High" ? "#C77D0A" : item === "Medium" ? "#2D6BFF" : "#94A3B8" }));
  const sourceCounts = useMemo(() => {
    const map = new Map<string, number>();
    scoped.forEach((ticket) => {
      const key = ticket.reportedBy.split("—")[0].trim() || "Service staff";
      map.set(key, (map.get(key) ?? 0) + 1);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [scoped]);

  return (
    <div>
      <PageHeader
        eyebrow="Service intake"
        title="Fault Reports"
        description="A single intake channel for equipment faults — from bedside report to triage, dispatch, and verified closure."
        actions={<><Button variant="secondary" onClick={async ()=>{ try{ await downloadPdf("tickets","fault-reports.pdf"); notify("PDF downloaded","success"); }catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}><Icon name="download" size={14}/> PDF</Button><Button icon="download" onClick={exportCsv}>Export CSV</Button><Button variant="primary" icon="plus" onClick={() => setModalOpen(true)} disabled={!canWrite}>Report fault</Button></>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Open reports", value: open.length, hint: `${scoped.filter((ticket) => ticket.status === "New").length} awaiting triage`, icon: "inbox" as IconName, cls: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" },
          { label: "Critical / high", value: scoped.filter((ticket) => (ticket.severity === "Critical" || ticket.severity === "High") && ticket.status !== "Closed").length, hint: "operational-impact risk", icon: "alert" as IconName, cls: "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" },
          { label: "Converted to jobs", value: converted.length, hint: "linked work orders", icon: "wrench" as IconName, cls: "bg-teal-50 text-teal-600 dark:bg-teal-400/10 dark:text-teal-300" },
          { label: "Closed reports", value: closed.length, hint: "resolved and verified", icon: "checkCircle" as IconName, cls: "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" }
        ].map((item) => (
          <Card key={item.label} className="flex items-center gap-3.5 p-4">
            <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", item.cls)}><Icon name={item.icon} size={19} /></span>
            <div>
              <div className="text-[20px] font-semibold leading-none tracking-[-0.03em] text-ink tabular">{item.value}</div>
              <div className="mt-1 text-[11px] font-semibold text-ink">{item.label}</div>
              <div className="text-[10px] text-muted">{item.hint}</div>
            </div>
          </Card>
        ))}
      </div>

      {critical.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 dark:border-rose-400/20 dark:bg-rose-400/[0.07]">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300"><Icon name="alert" size={17} /></span>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-ink">{critical.length} critical fault{critical.length === 1 ? "" : "s"} require immediate dispatch</div>
            <div className="text-[10.5px] text-muted">{critical.map((ticket) => `${ticket.id} · ${devices.get(ticket.deviceId ?? "")?.tag}`).join(" · ")}</div>
          </div>
          <Button size="sm" variant="danger" icon="zap" onClick={() => dispatch(critical[0])} disabled={!canWrite}>Dispatch first</Button>
        </div>
      )}

      <Card>
        <div className="px-4 pt-1 sm:px-5">
          <Tabs
            tabs={[
              { id: "inbox", label: "Inbox", count: scoped.length },
              { id: "board", label: "Triage board", count: open.length },
              { id: "analytics", label: "Fault trends" }
            ]}
            value={tab}
            onChange={setTab}
            className="border-b-0"
          />
        </div>

        {tab === "inbox" && (
          <div>
            <div className="flex flex-wrap items-center gap-2 border-t border-line bg-raised/40 px-4 py-2.5 sm:px-5">
              <SearchInput value={query} onChange={setQuery} placeholder="Search ticket, device, reporter…" className="w-full sm:w-[270px]" />
              <Select value={severity} onChange={(event) => setSeverity(event.target.value)} className="w-full sm:w-[140px]">
                <option value="all">All severities</option>
                {SEVERITIES.map((item) => <option key={item}>{item}</option>)}
              </Select>
              <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full sm:w-[130px]">
                <option value="all">All statuses</option>
                {STATUSES.map((item) => <option key={item}>{item}</option>)}
              </Select>
              <span className="ml-auto text-[11px] text-muted">{filtered.length} reports</span>
              <Button size="sm" icon="plus" onClick={() => setModalOpen(true)} disabled={!canWrite}>Report fault</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left">
                <thead>
                  <tr className="border-b border-line text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-5 py-2.5">Report</th>
                    <th className="px-3 py-2.5">Device</th>
                    <th className="px-3 py-2.5">Reporter</th>
                    <th className="px-3 py-2.5">Severity</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Reported</th>
                    <th className="px-5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((ticket) => {
                    const device = devices.get(ticket.deviceId ?? "");
                    return (
                      <tr key={ticket.id} className="group border-b border-line/70 last:border-0 hover:bg-raised/50">
                        <td className="px-5 py-3">
                          <button onClick={() => setSelected(ticket)} className="max-w-[280px] text-left">
                            <div className="truncate text-[12px] font-semibold text-ink group-hover:text-brand">{ticket.issue}</div>
                            <div className="text-[9.5px] tabular text-muted">{ticket.id}</div>
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <Link href={ticket.deviceId ? `/assets/${ticket.deviceId}` : "/assets"} className="block text-[11px] font-medium text-ink hover:text-brand">{device?.name}</Link>
                          <div className="text-[9.5px] text-muted">{device?.tag} · {sites.get(device?.siteId ?? "")?.short}</div>
                        </td>
                        <td className="px-3 py-3 text-[10.5px] text-muted">{ticket.reportedBy}</td>
                        <td className="px-3 py-3"><Badge tone={severityTone(ticket.severity)} dot>{ticket.severity}</Badge></td>
                        <td className="px-3 py-3"><Badge tone={statusTone(ticket.status)} dot>{ticket.status}</Badge></td>
                        <td className="px-3 py-3">
                          <div className="text-[10.5px] text-ink">{relativeTime(ticket.createdAt)}</div>
                          <div className="text-[9.5px] text-muted">{fmtDateTime(ticket.createdAt)}</div>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => setSelected(ticket)}>Open</Button>
                            {ticket.status === "New" && <Button size="sm" variant="secondary" onClick={() => triage(ticket)} disabled={!canWrite}>Triage</Button>}
                            {ticket.status !== "Converted" && ticket.status !== "Closed" && <Button size="sm" variant="primary" icon="wrench" onClick={() => dispatch(ticket)} disabled={!canWrite}>Dispatch</Button>}
                            {ticket.workOrderId && <Link href={`/work-orders/${ticket.workOrderId}`} className="rounded-md border border-line px-2 py-1 text-[10px] font-semibold text-brand hover:bg-raised">{ticket.workOrderId}</Link>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && <EmptyState icon="alert" title="No fault reports match" description="Clear the filters or report a new fault." action={<Button variant="primary" icon="plus" onClick={() => setModalOpen(true)}>Report fault</Button>} />}
            </div>
          </div>
        )}

        {tab === "board" && (
          <div className="grid grid-cols-1 gap-4 border-t border-line p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-4">
            {STATUSES.map((column) => {
              const tickets = scoped.filter((ticket) => ticket.status === column).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
              return (
                <div key={column} className="rounded-xl border border-line bg-raised/30 p-2.5">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">
                      <span className={cn("h-1.5 w-1.5 rounded-full", column === "New" ? "bg-amber-500" : column === "Triaged" ? "bg-blue-500" : column === "Converted" ? "bg-emerald-500" : "bg-slate-400")} />
                      {column}
                    </span>
                    <span className="rounded-full bg-surface px-1.5 py-0.5 text-[9.5px] font-semibold tabular text-muted ring-1 ring-line">{tickets.length}</span>
                  </div>
                  <div className="space-y-2">
                    {tickets.map((ticket) => {
                      const device = devices.get(ticket.deviceId ?? "");
                      return (
                        <button key={ticket.id} onClick={() => setSelected(ticket)} className="w-full rounded-lg border border-line bg-surface p-2.5 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[9px] font-semibold text-muted">{ticket.id}</span>
                            <Badge tone={severityTone(ticket.severity)}>{ticket.severity}</Badge>
                          </div>
                          <div className="mt-1.5 line-clamp-2 text-[10.5px] font-medium leading-snug text-ink">{ticket.issue}</div>
                          <div className="mt-1.5 flex items-center gap-1.5 text-[9px] text-muted">
                            <Icon name="monitor" size={10} />
                            <span className="truncate">{device?.tag} · {device?.department}</span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between border-t border-line/70 pt-1.5">
                            <span className="text-[8.5px] text-muted">{relativeTime(ticket.createdAt)}</span>
                            {ticket.workOrderId && <span className="text-[8.5px] font-semibold text-brand">{ticket.workOrderId}</span>}
                          </div>
                        </button>
                      );
                    })}
                    {tickets.length === 0 && <div className="rounded-lg border border-dashed border-line px-2 py-6 text-center text-[9.5px] text-muted">No reports</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === "analytics" && (
          <div className="grid grid-cols-1 gap-5 border-t border-line p-4 sm:p-5 xl:grid-cols-2">
            <Card className="shadow-none">
              <CardHeader title="Faults by severity" subtitle="All reports in scope" />
              <div className="px-4 py-4">
                <Donut segments={severityCounts} size={150} thickness={14} centerLabel="Reports" centerValue={String(scoped.length)} />
              </div>
            </Card>
            <Card className="shadow-none">
              <CardHeader title="Faults by reporter group" subtitle="Service intake sources" />
              <div className="space-y-3 px-5 py-4">
                {sourceCounts.map(([label, count]) => (
                  <div key={label}>
                    <div className="mb-1 flex items-center justify-between text-[10.5px]"><span className="truncate font-medium text-ink">{label}</span><span className="font-semibold tabular text-muted">{count}</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: `${(count / Math.max(1, scoped.length)) * 100}%` }} /></div>
                  </div>
                ))}
                {sourceCounts.length === 0 && <div className="text-[11px] text-muted">No reports in scope.</div>}
              </div>
            </Card>
            <Card className="shadow-none xl:col-span-2">
              <CardHeader title="Conversion and closure" subtitle="Intake funnel" />
              <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-4">
                {[
                  { label: "Reported", value: scoped.length, hint: "all time in scope", tone: "info" as const },
                  { label: "Triaged", value: scoped.filter((ticket) => ticket.status !== "New").length, hint: "reviewed by biomed", tone: "warn" as const },
                  { label: "Converted", value: converted.length, hint: "linked to work orders", tone: "good" as const },
                  { label: "Closed", value: closed.length, hint: "verified resolution", tone: "neutral" as const }
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-line p-3">
                    <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</div>
                    <div className="mt-1 text-[20px] font-semibold tabular text-ink">{item.value}</div>
                    <div className="mt-0.5 text-[9.5px] text-muted">{item.hint}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Triage queue" subtitle="Newest open reports, highest severity first" action={<Badge tone={open.length > 0 ? "warn" : "good"}>{open.length} open</Badge>} />
          <div className="divide-y divide-line/70">
            {[...open].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity)).slice(0, 5).map((ticket) => {
              const device = devices.get(ticket.deviceId ?? "");
              return (
                <div key={ticket.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", ticket.severity === "Critical" ? "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" : "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300")}><Icon name="alert" size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <button onClick={() => setSelected(ticket)} className="block max-w-full truncate text-left text-[12px] font-semibold text-ink hover:text-brand">{ticket.issue}</button>
                    <div className="text-[10px] text-muted">{device?.name} · {device?.tag} · {ticket.reportedBy}</div>
                  </div>
                  <Badge tone={severityTone(ticket.severity)}>{ticket.severity}</Badge>
                  <Button size="sm" variant="secondary" icon="wrench" onClick={() => dispatch(ticket)} disabled={!canWrite}>Dispatch</Button>
                </div>
              );
            })}
            {open.length === 0 && <div className="px-5 py-10 text-center text-[12px] text-muted">No open fault reports. The equipment fleet is clear.</div>}
          </div>
        </Card>
        <Card>
          <CardHeader title="Intake guidance" subtitle="For service staff" />
          <div className="space-y-3 px-5 py-4 text-[11px] leading-relaxed text-muted">
            <div className="flex gap-2"><Icon name="alert" size={14} className="mt-0.5 shrink-0 text-rose-500" /><span><strong className="text-ink">Critical</strong> — safety risk, line stoppage, or critical equipment lockout. Dispatch immediately.</span></div>
            <div className="flex gap-2"><Icon name="clock" size={14} className="mt-0.5 shrink-0 text-amber-500" /><span><strong className="text-ink">High</strong> — reduced diagnostic quality or intermittent failure. Same-day response.</span></div>
            <div className="flex gap-2"><Icon name="info" size={14} className="mt-0.5 shrink-0 text-blue-500" /><span><strong className="text-ink">Medium / Low</strong> — cosmetic, workflow, or scheduled maintenance items. Triage within one business day.</span></div>
            <div className="rounded-lg border border-line bg-raised/40 p-2.5 text-[10px]">All reports are timestamped and linked to the device history file for traceability.</div>
          </div>
        </Card>
      </div>

      <IntakeModal open={modalOpen} onClose={() => setModalOpen(false)} />

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected ? `${selected.id} · ${selected.severity} severity` : "Fault report"} subtitle={selected ? `${devices.get(selected.deviceId ?? "")?.name} · ${devices.get(selected.deviceId ?? "")?.tag}` : undefined}
        footer={selected && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {selected.status === "New" && <Button size="sm" onClick={() => triage(selected)} disabled={!canWrite} icon="eye">Mark triaged</Button>}
              {selected.status !== "Closed" && <Button size="sm" variant="ghost" onClick={() => close(selected)} disabled={!canWrite}>Close report</Button>}
            </div>
            {selected.status !== "Converted" && selected.status !== "Closed" ? (
              <Button variant="primary" icon="wrench" onClick={() => dispatch(selected)} disabled={!canWrite}>Convert to work order</Button>
            ) : selected.workOrderId ? (
              <Link href={`/work-orders/${selected.workOrderId}`}><Button variant="primary" icon="arrowRight">Open {selected.workOrderId}</Button></Link>
            ) : null}
          </div>
        )}>
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={severityTone(selected.severity)} dot>{selected.severity}</Badge>
              <Badge tone={statusTone(selected.status)} dot>{selected.status}</Badge>
              <span className="text-[10.5px] text-muted">Reported {relativeTime(selected.createdAt)}</span>
            </div>

            <div className="rounded-xl border border-line bg-raised/40 p-3">
              <div className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">Issue</div>
              <p className="mt-1 text-[12px] leading-relaxed text-ink">{selected.issue}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-line p-3">
                <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Reported by</div>
                <div className="mt-1 text-[11px] font-medium text-ink">{selected.reportedBy}</div>
              </div>
              <div className="rounded-xl border border-line p-3">
                <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Reported at</div>
                <div className="mt-1 text-[11px] font-medium text-ink">{fmtDateTime(selected.createdAt)}</div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Device</div>
              <Link href={selected.deviceId ? `/assets/${selected.deviceId}` : "/assets"} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 transition hover:bg-raised">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-raised text-muted"><Icon name="monitor" size={15} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11.5px] font-semibold text-ink">{devices.get(selected.deviceId ?? "")?.name}</div>
                  <div className="text-[9.5px] text-muted">{devices.get(selected.deviceId ?? "")?.tag} · {devices.get(selected.deviceId ?? "")?.department} · {sites.get(devices.get(selected.deviceId ?? "")?.siteId ?? "")?.short}</div>
                </div>
                <Badge tone={devices.get(selected.deviceId ?? "")?.status === "Operational" ? "good" : "danger"}>{devices.get(selected.deviceId ?? "")?.status}</Badge>
              </Link>
            </div>

            {selected.workOrderId && (
              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Linked work order</div>
                <Link href={`/work-orders/${selected.workOrderId}`} className="flex items-center gap-2.5 rounded-xl border border-brand/25 bg-brand-50/50 px-3 py-2.5 transition hover:bg-brand-50 dark:border-brand-500/25 dark:bg-brand-500/[0.06]">
                  <Icon name="wrench" size={15} className="text-brand" />
                  <span className="flex-1 text-[11.5px] font-semibold text-brand">{selected.workOrderId}</span>
                  <Icon name="arrowRight" size={13} className="text-brand" />
                </Link>
              </div>
            )}

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Timeline</div>
              <div className="space-y-0">
                {[
                  { label: "Fault reported", at: selected.createdAt, done: true },
                  { label: "Service triage", at: selected.status !== "New" ? selected.createdAt : null, done: selected.status !== "New" },
                  { label: "Work order dispatched", at: selected.workOrderId ? selected.createdAt : null, done: !!selected.workOrderId },
                  { label: "Verified closure", at: selected.status === "Closed" ? selected.createdAt : null, done: selected.status === "Closed" }
                ].map((step, index) => (
                  <div key={step.label} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[9px]", step.done ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300" : "bg-raised text-muted")}>{step.done ? <Icon name="check" size={10} /> : index + 1}</span>
                      {index < 3 && <span className={cn("h-6 w-px", step.done ? "bg-emerald-200 dark:bg-emerald-400/20" : "bg-line")} />}
                    </div>
                    <div className="pb-1.5">
                      <div className={cn("text-[10.5px]", step.done ? "font-medium text-ink" : "text-muted")}>{step.label}</div>
                      {step.at && <div className="text-[9px] text-muted">{fmtDateTime(step.at)}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
