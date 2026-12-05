"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { Card, CardHeader, Badge } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export default function PortalHome() {
  const { state, currentUser } = useStore();
  const client = state.clients[0];
  const openWos = state.workOrders.filter((w) => w.status === "Open" || w.status === "In Progress");
  const openTickets = state.tickets.filter((t) => t.status !== "Closed" && t.status !== "Converted");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Welcome{client ? ", " + client.name : ""}</h1>
        <p className="mt-1 text-sm text-slate-500">View the status of your equipment, service requests, and work orders.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><div className="px-5 py-4"><div className="text-xs font-medium uppercase tracking-wide text-slate-500">My devices</div><div className="mt-2 text-3xl font-semibold text-slate-900">{state.devices.length}</div></div></Card>
        <Card><div className="px-5 py-4"><div className="text-xs font-medium uppercase tracking-wide text-slate-500">Open work orders</div><div className="mt-2 text-3xl font-semibold text-slate-900">{openWos.length}</div></div></Card>
        <Card><div className="px-5 py-4"><div className="text-xs font-medium uppercase tracking-wide text-slate-500">Open service requests</div><div className="mt-2 text-3xl font-semibold text-slate-900">{openTickets.length}</div></div></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recent work orders" subtitle="Latest service activity for your equipment" />
          <div className="p-0" >
            <div className="divide-y divide-slate-100">
              {state.workOrders.slice(0, 6).map((w) => (
                <Link key={w.id} href={"/portal/work-orders/" + w.id} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">{w.title}</div>
                    <div className="text-xs text-slate-500">{w.id} · Due {fmtDate(w.dueAt)}</div>
                  </div>
                  <Badge tone={w.status === "Completed" ? "good" : w.status === "In Progress" ? "info" : w.status === "On Hold" ? "warn" : "neutral"}>{w.status}</Badge>
                </Link>
              ))}
              {state.workOrders.length === 0 && <div className="px-5 py-8 text-sm text-slate-500">No work orders yet.</div>}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="My devices" subtitle="Equipment covered by your account" />
          <div className="p-0" >
            <div className="divide-y divide-slate-100">
              {state.devices.slice(0, 6).map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">{d.name}</div>
                    <div className="text-xs text-slate-500">{d.tag} · {d.manufacturer} {d.model}</div>
                  </div>
                  <Badge tone={d.status === "Operational" ? "good" : d.status === "Fault" ? "danger" : "warn"}>{d.status}</Badge>
                </div>
              ))}
              {state.devices.length === 0 && <div className="px-5 py-8 text-sm text-slate-500">No devices assigned to your account.</div>}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
