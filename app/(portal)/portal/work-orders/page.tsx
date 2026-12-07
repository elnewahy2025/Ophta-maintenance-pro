"use client";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { Card, CardHeader, Badge } from "@/components/ui";
import { fmtDate, downloadPdf } from "@/lib/utils";

export default function PortalWorkOrders() {
  const { state } = useStore();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold text-ink">Work orders</h1>
        <p className="mt-1 text-sm text-muted">Service work orders for your equipment.</p></div><button onClick={async()=>{try{await downloadPdf("work-orders","my-work-orders.pdf");}catch{}}} className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-raised">Download PDF</button></div>
      <Card>
        <CardHeader title="Work orders" subtitle={state.workOrders.length + " total"} />
        <div className="p-0 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
              <tr><th className="px-5 py-3">ID</th><th className="px-5 py-3">Title</th><th className="px-5 py-3">Device</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Priority</th><th className="px-5 py-3">Due</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {state.workOrders.map((w) => {
                const dev = state.devices.find((d) => d.id === w.deviceId);
                return (
                  <tr key={w.id} className="hover:bg-raised">
                    <td className="px-5 py-3 font-medium text-ink"><Link className="hover:underline" href={"/portal/work-orders/" + w.id}>{w.id}</Link></td>
                    <td className="px-5 py-3 text-ink">{w.title}</td>
                    <td className="px-5 py-3 text-muted">{dev ? dev.name : w.deviceId}</td>
                    <td className="px-5 py-3"><Badge tone={w.status === "Completed" ? "good" : w.status === "In Progress" ? "info" : w.status === "On Hold" ? "warn" : "neutral"}>{w.status}</Badge></td>
                    <td className="px-5 py-3 text-muted">{w.priority}</td>
                    <td className="px-5 py-3 text-muted">{fmtDate(w.dueAt)}</td>
                  </tr>
                );
              })}
              {state.workOrders.length === 0 && <tr><td className="px-5 py-8 text-sm text-muted" colSpan={6}>No work orders found.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
