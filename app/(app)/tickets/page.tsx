"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deviceMap, memberMap } from "@/lib/selectors";
import type { Ticket } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, PageHeader, SearchInput, Select, type Tone } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";

const STATUSES: Ticket["status"][] = [
  "New",
  "Acknowledged",
  "Triaged",
  "In Progress",
  "Resolved",
  "Converted",
  "Closed"
];

const SEVERITIES: Ticket["severity"][] = ["Critical", "High", "Medium", "Low"];

function severityTone(severity: Ticket["severity"]): Tone {
  return severity === "Critical" ? "danger" : severity === "High" ? "warn" : severity === "Medium" ? "info" : "neutral";
}

function ticketStatusTone(status: Ticket["status"]): Tone {
  switch (status) {
    case "New":
      return "warn";
    case "Acknowledged":
    case "Triaged":
    case "In Progress":
      return "info";
    case "Resolved":
    case "Converted":
      return "good";
    case "Closed":
      return "neutral";
    default:
      return "neutral";
  }
}

export default function TicketsInboxPage() {
  const { state } = useStore();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("open");
  const [severity, setSeverity] = useState("all");
  const [client, setClient] = useState("all");

  const devices = useMemo(() => deviceMap(state), [state]);
  const members = useMemo(() => memberMap(state), [state]);
  const clients = useMemo(() => new Map(state.clients.map((item) => [item.id, item])), [state.clients]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return state.tickets
      .filter((ticket) => {
        const device = ticket.deviceId ? devices.get(ticket.deviceId) : undefined;
        const clientName = ticket.clientId ? clients.get(ticket.clientId)?.name ?? "" : "";
        const assignee = ticket.assigneeId ? members.get(ticket.assigneeId)?.name ?? "" : "";
        const matchText =
          !text ||
          `${ticket.id} ${ticket.title} ${ticket.issue} ${ticket.equipmentName} ${ticket.assetTag} ${ticket.reportedBy} ${clientName} ${device?.name ?? ""} ${device?.tag ?? ""} ${assignee}`
            .toLowerCase()
            .includes(text);
        const matchStatus =
          status === "all"
            ? true
            : status === "open"
              ? ticket.status !== "Closed" && ticket.status !== "Resolved"
              : ticket.status === status;
        const matchSeverity = severity === "all" || ticket.severity === severity;
        const matchClient = client === "all" || ticket.clientId === client;
        return matchText && matchStatus && matchSeverity && matchClient;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [state.tickets, query, status, severity, client, devices, clients, members]);

  const open = state.tickets.filter((ticket) => ticket.status !== "Closed" && ticket.status !== "Resolved");
  const unassigned = open.filter((ticket) => !ticket.assigneeId);
  const waiting = state.tickets.filter((ticket) => ticket.status === "New" || ticket.status === "Acknowledged");
  const linked = state.tickets.filter((ticket) => ticket.workOrderId);

  return (
    <div>
      <PageHeader
        eyebrow="Service desk"
        title="Service Tickets"
        description="Every client request in one inbox. Triage, assign and reply, then create a work order when the job is ready to schedule."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Open tickets", value: open.length, hint: `${waiting.length} awaiting a first response`, icon: "inbox" as IconName, cls: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" },
          { label: "Unassigned", value: unassigned.length, hint: "needs a technician", icon: "users" as IconName, cls: "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" },
          { label: "Critical / high", value: open.filter((ticket) => ticket.severity === "Critical" || ticket.severity === "High").length, hint: "priority attention", icon: "alert" as IconName, cls: "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" },
          { label: "Linked work orders", value: linked.length, hint: "converted to jobs", icon: "wrench" as IconName, cls: "bg-teal-50 text-teal-600 dark:bg-teal-400/10 dark:text-teal-300" }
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

      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
          <SearchInput value={query} onChange={setQuery} placeholder="Search ticket, equipment, client?" className="w-full sm:w-[280px]" />
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full sm:w-[150px]">
            <option value="open">Open only</option>
            <option value="all">All statuses</option>
            {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
          <Select value={severity} onChange={(event) => setSeverity(event.target.value)} className="w-full sm:w-[140px]">
            <option value="all">All severities</option>
            {SEVERITIES.map((item) => <option key={item}>{item}</option>)}
          </Select>
          <Select value={client} onChange={(event) => setClient(event.target.value)} className="w-full sm:w-[170px]">
            <option value="all">All clients</option>
            {state.clients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
          <span className="ml-auto text-[11px] text-muted">{filtered.length} ticket{filtered.length === 1 ? "" : "s"}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left">
            <thead>
              <tr className="border-b border-line text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                <th className="px-5 py-2.5">Ticket</th>
                <th className="px-3 py-2.5">Client</th>
                <th className="px-3 py-2.5">Equipment</th>
                <th className="px-3 py-2.5">Severity</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Assignee</th>
                <th className="px-3 py-2.5">Updated</th>
                <th className="px-5 py-2.5 text-right">Open</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ticket) => {
                const device = ticket.deviceId ? devices.get(ticket.deviceId) : undefined;
                const clientName = ticket.clientId ? clients.get(ticket.clientId)?.name : "";
                const assignee = ticket.assigneeId ? members.get(ticket.assigneeId)?.name : "";
                return (
                  <tr key={ticket.id} className="group border-b border-line/70 last:border-0 hover:bg-raised/50">
                    <td className="px-5 py-3">
                      <Link href={`/tickets/${ticket.id}`} className="max-w-[300px] text-left">
                        <div className="truncate text-[12px] font-semibold text-ink group-hover:text-brand">{ticket.title || ticket.issue}</div>
                        <div className="text-[9.5px] tabular text-muted">{ticket.id} - {relativeTime(ticket.createdAt)}</div>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-[11px] font-medium text-ink">{clientName || "Internal"}</div>
                      <div className="text-[9.5px] text-muted">{ticket.contactName || ticket.reportedBy}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-[11px] text-ink">{ticket.equipmentName || device?.name || "Not recorded"}</div>
                      <div className="text-[9.5px] text-muted">{ticket.assetTag || device?.tag || ""}</div>
                    </td>
                    <td className="px-3 py-3"><Badge tone={severityTone(ticket.severity)} dot>{ticket.severity}</Badge></td>
                    <td className="px-3 py-3"><Badge tone={ticketStatusTone(ticket.status)} dot>{ticket.status}</Badge></td>
                    <td className="px-3 py-3 text-[10.5px] text-muted">{assignee || "Unassigned"}</td>
                    <td className="px-3 py-3 text-[10px] text-muted">{ticket.workOrderId ? ticket.workOrderId : relativeTime(ticket.createdAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/tickets/${ticket.id}`}>
                        <Button size="sm" variant="ghost" iconRight="arrowRight">Open</Button>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <EmptyState icon="inbox" title="No tickets match" description="Clear the filters or wait for a client to submit a service request." />
          )}
        </div>
      </Card>
    </div>
  );
}
