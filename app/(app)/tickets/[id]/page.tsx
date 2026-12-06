"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import type { Ticket, TicketDetail, TicketStatus } from "@/lib/types";
import { cn, fmtDateTime, relativeTime } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, Field, Select, Textarea, type Tone } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";

const STATUS_FLOW: TicketStatus[] = [
  "New",
  "Acknowledged",
  "Triaged",
  "In Progress",
  "Resolved",
  "Converted",
  "Closed"
];

function severityTone(severity: Ticket["severity"]): Tone {
  return severity === "Critical" ? "danger" : severity === "High" ? "warn" : severity === "Medium" ? "info" : "neutral";
}

function statusTone(status: TicketStatus): Tone {
  if (status === "New") return "warn";
  if (status === "Resolved" || status === "Converted") return "good";
  if (status === "Closed") return "neutral";
  return "info";
}

function safeDate(value: string | null | undefined): string {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return fmtDateTime(value);
}

function DetailRow({ label, value, icon }: { label: string; value?: string | null; icon?: IconName }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5">
      {icon && <Icon name={icon} size={14} className="mt-0.5 shrink-0 text-muted" />}
      <div className="min-w-0">
        <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">{label}</div>
        <div className="mt-0.5 whitespace-pre-wrap break-words text-[11.5px] font-medium text-ink">{value || "Not recorded"}</div>
      </div>
    </div>
  );
}

export default function StaffTicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { state, updateTicket, sendTicketMessage, convertTicket, notify, canWrite } = useStore();
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [visibility, setVisibility] = useState<"client" | "internal">("client");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/tickets/${id}`, { credentials: "same-origin", cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as { detail?: TicketDetail; message?: string } | null;
      if (!response.ok || !payload?.detail) {
        setError(payload?.message ?? "Ticket could not be loaded.");
        return;
      }
      setDetail(payload.detail);
      setError(null);
    } catch {
      setError("The server could not be reached.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const ticket = detail?.ticket ?? state.tickets.find((item) => item.id === id) ?? null;
  const members = useMemo(
    () => [...state.team].sort((a, b) => a.name.localeCompare(b.name)),
    [state.team]
  );

  const setStatus = async (status: TicketStatus) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    setBusy(true);
    const result = await updateTicket(id, { status });
    setBusy(false);
    if (result) {
      notify(`Ticket marked ${status.toLowerCase()}`, "success");
      void load();
    }
  };

  const setAssignee = async (assigneeId: string) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    setBusy(true);
    const result = await updateTicket(id, { assigneeId: assigneeId || null });
    setBusy(false);
    if (result) {
      notify(assigneeId ? "Ticket assigned" : "Ticket unassigned", "success");
      void load();
    }
  };

  const submitReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reply.trim()) return;
    if (!canWrite) return notify("Your role is read-only", "warning");
    setBusy(true);
    const result = await sendTicketMessage(id, reply.trim(), visibility);
    setBusy(false);
    if (result) {
      setReply("");
      void load();
    }
  };

  const createWorkOrder = async () => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    setBusy(true);
    const workOrderId = await convertTicket(id);
    setBusy(false);
    if (workOrderId) {
      router.push(`/work-orders/${workOrderId}`);
    }
  };

  if (loading && !ticket) {
    return <div className="py-20 text-center text-[12px] text-muted">Loading ticket...</div>;
  }

  if (!ticket) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">{error ?? "Ticket not found."}</p>
        <Link href="/tickets" className="text-sm font-semibold text-brand hover:underline">Back to service tickets</Link>
      </div>
    );
  }

  const messages = detail?.messages ?? [];
  const attachments = detail?.attachments ?? [];
  const workOrder = detail?.workOrder ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href="/tickets" className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-brand">
            <Icon name="chevronLeft" size={13} /> Service tickets
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-ink">{ticket.title || ticket.issue}</h1>
            <Badge tone={severityTone(ticket.severity)} dot>{ticket.severity}</Badge>
            <Badge tone={statusTone(ticket.status)} dot>{ticket.status}</Badge>
          </div>
          <div className="mt-1.5 text-[11.5px] text-muted">
            <span className="font-mono font-semibold text-ink">{ticket.id}</span> - submitted {relativeTime(ticket.createdAt)} by {ticket.reportedBy}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ticket.workOrderId ? (
            <Link href={`/work-orders/${ticket.workOrderId}`}>
              <Button variant="secondary" icon="wrench">Open {ticket.workOrderId}</Button>
            </Link>
          ) : (
            <Button variant="primary" icon="wrench" onClick={createWorkOrder} disabled={!canWrite || busy}>Create work order</Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11.5px] text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300">{error}</div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Reported issue" subtitle={`${ticket.category} - ${ticket.equipmentName || "Equipment not named"}`} />
            <div className="space-y-4 px-5 py-4">
              <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-ink">{ticket.issue}</p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <DetailRow label="Equipment" value={ticket.equipmentName} icon="monitor" />
                <DetailRow label="Asset tag / serial" value={ticket.assetTag} icon="qr" />
                <DetailRow label="Location" value={ticket.location} icon="mapPin" />
                <DetailRow label="Fault started" value={safeDate(ticket.startedAt)} icon="clock" />
                <DetailRow label="Downtime / impact" value={ticket.downtimeImpact} icon="activity" />
                <DetailRow label="Preferred visit" value={ticket.preferredVisit} icon="calendar" />
                <DetailRow label="Safety notes" value={ticket.safetyNotes} icon="shield" />
                <DetailRow label="Access notes" value={ticket.accessNotes} icon="key" />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Conversation"
              subtitle={`${messages.length} message${messages.length === 1 ? "" : "s"} - client updates are emailed`}
              action={<Badge tone="info">Threaded</Badge>}
            />
            <div className="space-y-3 px-5 py-4">
              {messages.length === 0 && (
                <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[11.5px] text-muted">
                  No messages yet. Reply to the client or leave an internal note below.
                </p>
              )}
              {messages.map((message) => {
                const fromClient = message.authorRole === "Client";
                return (
                  <div key={message.id} className={cn("rounded-xl border p-3", fromClient ? "border-blue-200 bg-blue-50/60 dark:border-blue-400/20 dark:bg-blue-400/[0.06]" : message.visibility === "internal" ? "border-amber-200 bg-amber-50/60 dark:border-amber-400/20 dark:bg-amber-400/[0.06]" : "border-line bg-surface")}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11.5px] font-semibold text-ink">{message.authorName}</span>
                      <Badge tone={fromClient ? "info" : message.visibility === "internal" ? "warn" : "neutral"}>
                        {fromClient ? "Client" : message.visibility === "internal" ? "Internal note" : "Staff reply"}
                      </Badge>
                      <span className="ml-auto text-[9.5px] text-muted">{relativeTime(message.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-[12px] leading-relaxed text-ink">{message.body}</p>
                  </div>
                );
              })}

              <form onSubmit={submitReply} className="space-y-2.5 rounded-xl border border-line bg-raised/40 p-3">
                <Field label="Reply to the ticket">
                  <Textarea
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    placeholder="Share an update, ask for more detail, or record an internal note..."
                    className="min-h-[90px]"
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-2">
                  <Select value={visibility} onChange={(event) => setVisibility(event.target.value as "client" | "internal")} className="w-[180px]">
                    <option value="client">Client-visible reply</option>
                    <option value="internal">Internal note</option>
                  </Select>
                  <span className="text-[10px] text-muted">
                    {visibility === "client" ? "The client sees this and is emailed." : "Only staff can see internal notes."}
                  </span>
                  <Button type="submit" variant="primary" icon="send" className="ml-auto" disabled={!canWrite || busy || !reply.trim()}>
                    Post reply
                  </Button>
                </div>
              </form>
            </div>
          </Card>

          {attachments.length > 0 && (
            <Card>
              <CardHeader title="Photos" subtitle={`${attachments.length} attached by the client`} />
              <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-3 lg:grid-cols-4">
                {attachments.map((attachment) => (
                  <a key={attachment.id} href={attachment.dataUrl} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-line bg-raised">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={attachment.dataUrl} alt={attachment.filename} className="h-28 w-full object-cover transition group-hover:scale-[1.02]" />
                    <div className="truncate px-2.5 py-1.5 text-[10px] text-muted">{attachment.filename}</div>
                  </a>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Service workflow" subtitle="Status, ownership and the linked job" />
            <div className="space-y-3 px-5 py-4">
              <Field label="Status">
                <Select value={ticket.status} onChange={(event) => void setStatus(event.target.value as TicketStatus)} disabled={!canWrite || busy}>
                  {STATUS_FLOW.map((status) => <option key={status}>{status}</option>)}
                </Select>
              </Field>
              <Field label="Assigned technician">
                <Select value={ticket.assigneeId ?? ""} onChange={(event) => void setAssignee(event.target.value)} disabled={!canWrite || busy}>
                  <option value="">Unassigned</option>
                  {members.map((member) => <option key={member.id} value={member.id}>{member.name} - {member.role}</option>)}
                </Select>
              </Field>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(["Acknowledged", "In Progress", "Resolved"] as TicketStatus[]).map((status) => (
                  <Button key={status} size="sm" variant={ticket.status === status ? "primary" : "secondary"} onClick={() => void setStatus(status)} disabled={!canWrite || busy}>
                    {status}
                  </Button>
                ))}
              </div>
              {workOrder ? (
                <div className="rounded-xl border border-brand/25 bg-brand-50/50 p-3 dark:border-brand-500/25 dark:bg-brand-500/[0.06]">
                  <div className="flex items-center gap-2">
                    <Icon name="wrench" size={15} className="text-brand" />
                    <Link href={`/work-orders/${workOrder.id}`} className="text-[12px] font-semibold text-brand hover:underline">{workOrder.id}</Link>
                    <Badge tone={workOrder.status === "Completed" ? "good" : "info"}>{workOrder.status}</Badge>
                  </div>
                  <div className="mt-1.5 text-[10.5px] text-muted">
                    {workOrder.assigneeName} - due {safeDate(workOrder.dueAt)}
                  </div>
                  <div className="mt-2 text-[10px] text-muted">
                    Checklist {workOrder.checklistDone}/{workOrder.checklistTotal} complete
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${workOrder.checklistTotal ? (workOrder.checklistDone / workOrder.checklistTotal) * 100 : 0}%` }} />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-line p-3 text-[10.5px] leading-relaxed text-muted">
                  No work order yet. Use <strong className="text-ink">Create work order</strong> when the request is ready to schedule.
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Client & contact" subtitle={detail?.clientName || "Internal request"} />
            <div className="space-y-2.5 px-5 py-4">
              <DetailRow label="Client company" value={detail?.clientName} icon="building" />
              <DetailRow label="Contact" value={ticket.contactName || ticket.reportedBy} icon="users" />
              <DetailRow label="Phone" value={ticket.contactPhone} icon="phone" />
              <DetailRow label="Email" value={ticket.contactEmail} icon="mail" />
            </div>
          </Card>

          <Card>
            <CardHeader title="Timeline" />
            <div className="space-y-0 px-5 py-4">
              {[
                { label: "Submitted", at: ticket.createdAt, done: true },
                { label: "Acknowledged / triaged", at: ticket.status !== "New" ? ticket.createdAt : null, done: ticket.status !== "New" },
                { label: "Work order created", at: workOrder ? workOrder.dueAt : null, done: !!workOrder },
                { label: "Resolved", at: ticket.status === "Resolved" || ticket.status === "Closed" ? ticket.createdAt : null, done: ticket.status === "Resolved" || ticket.status === "Closed" }
              ].map((step, index, list) => (
                <div key={step.label} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[9px]", step.done ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300" : "bg-raised text-muted")}>
                      {step.done ? <Icon name="check" size={10} /> : index + 1}
                    </span>
                    {index < list.length - 1 && <span className={cn("h-6 w-px", step.done ? "bg-emerald-200 dark:bg-emerald-400/20" : "bg-line")} />}
                  </div>
                  <div className="pb-1.5">
                    <div className={cn("text-[10.5px]", step.done ? "font-medium text-ink" : "text-muted")}>{step.label}</div>
                    {step.at && <div className="text-[9px] text-muted">{safeDate(step.at)}</div>}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
