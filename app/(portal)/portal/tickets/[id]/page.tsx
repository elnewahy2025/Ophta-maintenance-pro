"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import type { TicketDetail } from "@/lib/types";
import { fmtDate, fmtDateTime, relativeTime } from "@/lib/utils";
import { Badge, Card, CardHeader } from "@/components/ui";
import { Icon } from "@/components/icons";

function Field({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-800">{value}</div>
    </div>
  );
}

function safeDate(value?: string | null) {
  if (!value) return "Not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : fmtDateTime(value);
}

export default function PortalTicketDetail() {
  const { id } = useParams<{ id: string }>();
  const { sendTicketMessage, notify, state } = useStore();
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/tickets/${id}`, { credentials: "same-origin", cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as { detail?: TicketDetail; message?: string } | null;
      if (!response.ok || !payload?.detail) {
        setError(payload?.message ?? "This service request could not be loaded.");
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

  const submitReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reply.trim()) return;
    setBusy(true);
    const result = await sendTicketMessage(id, reply.trim(), "client");
    setBusy(false);
    if (result) {
      setReply("");
      notify("Your reply was sent", "success");
      void load();
    }
  };

  if (loading && !ticket) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading service request...</div>;
  }

  if (!ticket) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-500">{error ?? "Service request not found."}</p>
        <Link href="/portal/tickets" className="text-sm font-semibold text-slate-900 underline">Back to service requests</Link>
      </div>
    );
  }

  const messages = detail?.messages ?? [];
  const attachments = detail?.attachments ?? [];
  const workOrder = detail?.workOrder ?? null;
  const closed = ticket.status === "Closed";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/portal/tickets" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900">
          <Icon name="chevronLeft" size={13} /> Service requests
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold text-slate-900">{ticket.title || ticket.issue}</h1>
          <Badge tone={ticket.severity === "Critical" ? "danger" : ticket.severity === "High" ? "warn" : ticket.severity === "Medium" ? "info" : "neutral"}>{ticket.severity}</Badge>
          <Badge tone={ticket.status === "Closed" ? "neutral" : ticket.status === "Resolved" || ticket.status === "Converted" ? "good" : ticket.status === "In Progress" || ticket.status === "Acknowledged" || ticket.status === "Triaged" ? "info" : "warn"}>{ticket.status}</Badge>
        </div>
        <div className="mt-1.5 text-sm text-slate-500">
          <span className="font-mono font-semibold text-slate-700">{ticket.id}</span> - submitted {relativeTime(ticket.createdAt)}
        </div>
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}

      <Card>
        <CardHeader title="Your request" subtitle={`${ticket.category} - ${ticket.equipmentName || "Equipment not named"}`} />
        <div className="space-y-4 px-5 py-4">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{ticket.issue}</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field label="Equipment" value={ticket.equipmentName} />
            <Field label="Asset tag / serial" value={ticket.assetTag} />
            <Field label="Location" value={ticket.location} />
            <Field label="Fault started" value={ticket.startedAt ? safeDate(ticket.startedAt) : ""} />
            <Field label="Downtime / impact" value={ticket.downtimeImpact} />
            <Field label="Preferred visit" value={ticket.preferredVisit} />
            <Field label="Safety notes" value={ticket.safetyNotes} />
            <Field label="Access notes" value={ticket.accessNotes} />
          </div>
        </div>
      </Card>

      {attachments.length > 0 && (
        <Card>
          <CardHeader title="Photos" subtitle={`${attachments.length} attached`} />
          <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-3">
            {attachments.map((attachment) => (
              <a key={attachment.id} href={attachment.dataUrl} target="_blank" rel="noreferrer" className="overflow-hidden rounded-lg border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={attachment.dataUrl} alt={attachment.filename} className="h-28 w-full object-cover" />
                <div className="truncate px-2 py-1 text-[10px] text-slate-500">{attachment.filename}</div>
              </a>
            ))}
          </div>
        </Card>
      )}

      {workOrder && (
        <Card>
          <CardHeader title="Linked work order" subtitle={`${workOrder.id} - ${workOrder.assigneeName}`} action={<Badge tone={workOrder.status === "Completed" ? "good" : "info"}>{workOrder.status}</Badge>} />
          <div className="space-y-3 px-5 py-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Field label="Planned visit" value={safeDate(workOrder.dueAt)} />
              <Field label="Technician" value={workOrder.assigneeName} />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                <span>Service checklist</span>
                <span className="font-semibold text-slate-700">{workOrder.checklistDone}/{workOrder.checklistTotal} complete</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-slate-900" style={{ width: `${workOrder.checklistTotal ? (workOrder.checklistDone / workOrder.checklistTotal) * 100 : 0}%` }} />
              </div>
            </div>
            <Link href={`/portal/work-orders/${workOrder.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900 hover:underline">
              View work order <Icon name="arrowRight" size={13} />
            </Link>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Conversation" subtitle="Updates from you and the service team" />
        <div className="space-y-3 px-5 py-4">
          {messages.length === 0 && (
            <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-xs text-slate-500">
              No messages yet. Our team will reply here when the request is reviewed.
            </p>
          )}
          {messages.map((message) => {
            const fromClient = message.authorRole === "Client";
            return (
              <div key={message.id} className={fromClient ? "rounded-lg border border-slate-200 bg-slate-50 p-3" : "rounded-lg border border-blue-200 bg-blue-50 p-3"}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">{message.authorName}</span>
                  <Badge tone={fromClient ? "neutral" : "info"}>{fromClient ? "You" : "Service team"}</Badge>
                  <span className="ml-auto text-[10px] text-slate-400">{relativeTime(message.createdAt)}</span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{message.body}</p>
              </div>
            );
          })}

          {closed ? (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
              This request is closed. Submit a new service request if you need further help.
            </p>
          ) : (
            <form onSubmit={submitReply} className="space-y-2 rounded-lg border border-slate-200 p-3">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="reply">Add a reply</label>
              <textarea
                id="reply"
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                placeholder="Share an update, answer a question, or add more detail..."
                className="min-h-[90px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
              />
              <div className="flex justify-end">
                <button type="submit" disabled={busy || !reply.trim()} className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60">
                  <Icon name="send" size={14} /> {busy ? "Sending..." : "Send reply"}
                </button>
              </div>
            </form>
          )}
        </div>
      </Card>
    </div>
  );
}
