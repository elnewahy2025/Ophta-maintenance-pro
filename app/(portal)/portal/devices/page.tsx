"use client";
import { useStore } from "@/lib/store";
import { Card, CardHeader, Badge } from "@/components/ui";
import { fmtDate, downloadPdf } from "@/lib/utils";

export default function PortalDevices() {
  const { state } = useStore();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold text-slate-900">My devices</h1>
        <p className="mt-1 text-sm text-slate-500">Equipment registered to your account and its current service status.</p></div><button onClick={async()=>{try{await downloadPdf("devices","my-devices.pdf");}catch{}}} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Download PDF</button></div>
      <Card>
        <CardHeader title="Devices" subtitle={state.devices.length + " device(s)"} />
        <div className="p-0 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-5 py-3">Tag</th><th className="px-5 py-3">Device</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Serial</th><th className="px-5 py-3">Next PM</th><th className="px-5 py-3">Warranty end</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.devices.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-medium text-slate-900">{d.tag}</td>
                  <td className="px-5 py-3 text-slate-700"><div>{d.name}</div><div className="text-xs text-slate-500">{d.manufacturer} {d.model}</div></td>
                  <td className="px-5 py-3"><Badge tone={d.status === "Operational" ? "good" : d.status === "Fault" ? "danger" : "warn"}>{d.status}</Badge></td>
                  <td className="px-5 py-3 text-slate-600">{d.serial}</td>
                  <td className="px-5 py-3 text-slate-600">{fmtDate(d.nextPm)}</td>
                  <td className="px-5 py-3 text-slate-600">{fmtDate(d.warrantyEnd)}</td>
                </tr>
              ))}
              {state.devices.length === 0 && <tr><td className="px-5 py-8 text-sm text-slate-500" colSpan={6}>No devices assigned to your account.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
