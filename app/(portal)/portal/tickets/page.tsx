"use client";
import { useStore } from "@/lib/store";
import { Card, CardHeader, Badge } from "@/components/ui";
import { fmtDate, downloadPdf } from "@/lib/utils";

export default function PortalTickets() {
  const { state } = useStore();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold text-slate-900">Service requests</h1>
        <p className="mt-1 text-sm text-slate-500">Fault reports and service requests for your equipment.</p></div><button onClick={async()=>{try{await downloadPdf("tickets","my-service-requests.pdf");}catch{}}} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Download PDF</button></div>
      <Card>
        <CardHeader title="Service requests" subtitle={state.tickets.length + " total"} />
        <div className="p-0 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-5 py-3">ID</th><th className="px-5 py-3">Device</th><th className="px-5 py-3">Issue</th><th className="px-5 py-3">Severity</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Reported</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.tickets.map((t) => {
                const dev = state.devices.find((d) => d.id === t.deviceId);
                return (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">{t.id}</td>
                    <td className="px-5 py-3 text-slate-600">{dev ? dev.name : t.deviceId}</td>
                    <td className="px-5 py-3 text-slate-700">{t.issue}</td>
                    <td className="px-5 py-3"><Badge tone={t.severity === "Critical" ? "danger" : t.severity === "High" ? "warn" : "neutral"}>{t.severity}</Badge></td>
                    <td className="px-5 py-3"><Badge tone={t.status === "Closed" ? "good" : t.status === "Converted" ? "info" : "warn"}>{t.status}</Badge></td>
                    <td className="px-5 py-3 text-slate-600">{fmtDate(t.createdAt)}</td>
                  </tr>
                );
              })}
              {state.tickets.length === 0 && <tr><td className="px-5 py-8 text-sm text-slate-500" colSpan={6}>No service requests found.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
