"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { Card, CardHeader, Badge } from "@/components/ui";
import { fmtDate, downloadPdf } from "@/lib/utils";
import { useState } from "react";

export default function PortalWorkOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { state } = useStore();
  const [err, setErr] = useState<string | null>(null);
  const wo = state.workOrders.find((w) => w.id === id);
  if (!wo) return <div className="space-y-4"><p className="text-sm text-slate-500">Work order not found.</p><Link className="text-sm font-medium text-slate-900 underline" href="/portal/work-orders">Back to work orders</Link></div>;
  const dev = state.devices.find((d) => d.id === wo.deviceId);

  async function exportPdf() {
    try {
      await downloadPdf("work-order", (wo?.id || "work-order") + "-service-report.pdf", { id: wo?.id });
    } catch (e: any) { setErr(e?.message || "Could not generate PDF"); }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-sm text-slate-500"><Link className="hover:underline" href="/portal/work-orders">Work orders</Link> / {wo.id}</div>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">{wo.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{dev ? dev.name : wo.deviceId} · Due {fmtDate(wo.dueAt)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={wo.status === "Completed" ? "good" : wo.status === "In Progress" ? "info" : wo.status === "On Hold" ? "warn" : "neutral"}>{wo.status}</Badge>
          <button onClick={exportPdf} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Download PDF</button>
        </div>
      </div>
      {err && <div className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-700">{err}</div>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Details" />
          <div className="space-y-3 px-5 py-4 text-sm">
            <div className="flex justify-between gap-4"><span className="text-slate-500">Type</span><span className="font-medium text-slate-900">{wo.type}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Priority</span><span className="font-medium text-slate-900">{wo.priority}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Created</span><span className="font-medium text-slate-900">{fmtDate(wo.createdAt)}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Completed</span><span className="font-medium text-slate-900">{wo.completedAt ? fmtDate(wo.completedAt) : "—"}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Signed by</span><span className="font-medium text-slate-900">{wo.signedBy || "—"}</span></div>
            <div className="pt-2"><div className="text-slate-500">Description</div><div className="mt-1 text-slate-900 whitespace-pre-wrap">{wo.description || "—"}</div></div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Checklist" />
          <div>
            <ul className="space-y-2 text-sm">
              {wo.checklist.map((c) => (
                <li key={c.id} className="flex items-start gap-2">
                  <span className={c.done ? "mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-100 text-[10px] text-emerald-700" : "mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded bg-slate-100 text-[10px] text-slate-400"}>{c.done ? "✓" : ""}</span>
                  <span className={c.done ? "text-slate-700" : "text-slate-600"}>{c.label}</span>
                </li>
              ))}
              {wo.checklist.length === 0 && <li className="text-slate-500">No checklist items.</li>}
            </ul>
          </div>
        </Card>
      </div>
    </div>
  );
}
