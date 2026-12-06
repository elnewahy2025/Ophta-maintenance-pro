"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { Badge, Card, CardHeader } from "@/components/ui";
import { fmtDate, downloadPdf } from "@/lib/utils";

export default function PortalTickets() {
  const { state } = useStore();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Service requests</h1>
          <p className="mt-1 text-sm text-slate-500">Report an equipment issue, attach photos, and follow the service team&apos;s progress.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={async () => { try { await downloadPdf("tickets", "my-service-requests.pdf"); } catch {} }} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Download PDF</button>
          <Link href="/portal/tickets/new" className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">New service request</Link>
        </div>
      </div>

      <Card>
        <CardHeader title="Service requests" subtitle={state.tickets.length + " total"} />
        <div className="overflow-x-auto p-0">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Ticket</th>
                <th className="px-5 py-3">Equipment</th>
                <th className="px-5 py-3">Severity</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Submitted</th>
                <th className="px-5 py-3 text-right">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.tickets.map((ticket) => {
                const device = ticket.deviceId ? state.devices.find((item) => item.id === ticket.deviceId) : undefined;
                return (
                  <tr key={ticket.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <Link href={`/portal/tickets/${ticket.id}`} className="font-medium text-slate-900 hover:text-slate-700">{ticket.title || ticket.issue}</Link>
                      <div className="text-xs text-slate-400">{ticket.id}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{ticket.equipmentName || device?.name || "Not recorded"}</td>
                    <td className="px-5 py-3"><Badge tone={ticket.severity === "Critical" ? "danger" : ticket.severity === "High" ? "warn" : ticket.severity === "Medium" ? "info" : "neutral"}>{ticket.severity}</Badge></td>
                    <td className="px-5 py-3"><Badge tone={ticket.status === "Closed" ? "neutral" : ticket.status === "Resolved" || ticket.status === "Converted" ? "good" : ticket.status === "In Progress" || ticket.status === "Acknowledged" || ticket.status === "Triaged" ? "info" : "warn"}>{ticket.status}</Badge></td>
                    <td className="px-5 py-3 text-slate-600">{fmtDate(ticket.createdAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/portal/tickets/${ticket.id}`} className="text-sm font-semibold text-slate-900 underline-offset-2 hover:underline">View</Link>
                    </td>
                  </tr>
                );
              })}
              {state.tickets.length === 0 && (
                <tr>
                  <td className="px-5 py-10 text-center text-sm text-slate-500" colSpan={6}>
                    No service requests yet.{" "}
                    <Link href="/portal/tickets/new" className="font-semibold text-slate-900 underline">Submit your first request</Link>.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
