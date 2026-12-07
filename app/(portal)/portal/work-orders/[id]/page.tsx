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
  if (!wo) return <div className="space-y-4"><p className="text-sm text-muted">Work order not found.</p><Link className="text-sm font-medium text-ink underline" href="/portal/work-orders">Back to work orders</Link></div>;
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
          <div className="text-sm text-muted"><Link className="hover:underline" href="/portal/work-orders">Work orders</Link> / {wo.id}</div>
          <h1 className="mt-1 text-2xl font-semibold text-ink">{wo.title}</h1>
          <p className="mt-1 text-sm text-muted">{dev ? dev.name : wo.deviceId} · Due {fmtDate(wo.dueAt)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={wo.status === "Completed" ? "good" : wo.status === "In Progress" ? "info" : wo.status === "On Hold" ? "warn" : "neutral"}>{wo.status}</Badge>
          <button onClick={exportPdf} className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-raised">Download PDF</button>
        </div>
      </div>
      {err && <div className="rounded-md bg-danger/10 px-4 py-3 text-sm text-danger">{err}</div>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Details" />
          <div className="space-y-3 px-5 py-4 text-sm">
            <div className="flex justify-between gap-4"><span className="text-muted">Type</span><span className="font-medium text-ink">{wo.type}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted">Priority</span><span className="font-medium text-ink">{wo.priority}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted">Created</span><span className="font-medium text-ink">{fmtDate(wo.createdAt)}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted">Completed</span><span className="font-medium text-ink">{wo.completedAt ? fmtDate(wo.completedAt) : "—"}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted">Signed by</span><span className="font-medium text-ink">{wo.signedBy || "—"}</span></div>
            <div className="pt-2"><div className="text-muted">Description</div><div className="mt-1 text-ink whitespace-pre-wrap">{wo.description || "—"}</div></div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Checklist" />
          <div>
            <ul className="space-y-2 text-sm">
              {wo.checklist.map((c) => (
                <li key={c.id} className="flex items-start gap-2">
                  <span className={c.done ? "mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded bg-good/10 text-[10px] text-good" : "mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded bg-raised text-[10px] text-muted"}>{c.done ? "✓" : ""}</span>
                  <span className={c.done ? "text-ink" : "text-muted"}>{c.label}</span>
                </li>
              ))}
              {wo.checklist.length === 0 && <li className="text-muted">No checklist items.</li>}
            </ul>
          </div>
        </Card>
      </div>
    </div>
  );
}
