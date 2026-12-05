"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deviceMap, isOpen, memberMap, priorityTone, slaBreached, slaHoursLeft, statusTone } from "@/lib/selectors";
import { cn, downloadCsv, dueLabel, fmtDate, money , downloadPdf } from "@/lib/utils";
import type { WOStatus } from "@/lib/types";
import { Badge, Button, Card, EmptyState, PageHeader, SearchInput, Select, Tabs } from "@/components/ui";
import { Icon } from "@/components/icons";
import { WorkOrderModal } from "@/components/work-order-modal";

export default function WorkOrdersPage() {
  const { state, updateWorkOrder, canWrite, notify } = useStore();
  const [tab, setTab] = useState("active");
  const [view, setView] = useState<"list" | "board">("list");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [priority, setPriority] = useState("all");
  const [assignee, setAssignee] = useState("all");
  const [sort, setSort] = useState("priority");
  const [modalOpen, setModalOpen] = useState(false);

  const siteId = state.settings.activeSite;
  const scopedDevices = useMemo(() => state.devices.filter((device) => siteId === "all" || device.siteId === siteId), [state.devices, siteId]);
  const deviceIds = useMemo(() => new Set(scopedDevices.map((device) => device.id)), [scopedDevices]);
  const devices = useMemo(() => deviceMap(state), [state]);
  const members = useMemo(() => memberMap(state), [state]);

  const scoped = useMemo(() => state.workOrders.filter((wo) => deviceIds.has(wo.deviceId)), [state.workOrders, deviceIds]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    let rows = scoped.filter((wo) => {
      const device = devices.get(wo.deviceId);
      const matchText = !text || `${wo.id} ${wo.title} ${wo.description} ${device?.name ?? ""} ${device?.tag ?? ""}`.toLowerCase().includes(text);
      const matchType = type === "all" || wo.type === type;
      const matchPriority = priority === "all" || wo.priority === priority;
      const matchAssignee = assignee === "all" || wo.assigneeId === assignee;
      const matchTab =
        tab === "active" ? isOpen(wo) :
        tab === "all" ? true :
        wo.status === tab;
      return matchText && matchType && matchPriority && matchAssignee && matchTab;
    });
    const order = { Critical: 0, High: 1, Medium: 2, Low: 3 } as Record<string, number>;
    rows = rows.slice().sort((a, b) => {
      if (sort === "due") return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
      if (sort === "created") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sort === "sla") return slaHoursLeft(a) - slaHoursLeft(b);
      return order[a.priority] - order[b.priority] || new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
    });
    return rows;
  }, [scoped, query, type, priority, assignee, tab, sort, devices]);

  const open = scoped.filter(isOpen);
  const breached = open.filter(slaBreached);
  const completed = scoped.filter((wo) => wo.status === "Completed");

  const counts = {
    active: open.length,
    all: scoped.length,
    Open: scoped.filter((wo) => wo.status === "Open").length,
    "In Progress": scoped.filter((wo) => wo.status === "In Progress").length,
    "On Hold": scoped.filter((wo) => wo.status === "On Hold").length,
    Completed: completed.length,
    Cancelled: scoped.filter((wo) => wo.status === "Cancelled").length
  };

  const exportCsv = () => {
    downloadCsv(
      "optra-work-orders.csv",
      ["ID", "Title", "Type", "Device", "Priority", "Status", "Assignee", "Created", "Due", "Labor hours", "Cost"],
      filtered.map((wo) => [wo.id, wo.title, wo.type, devices.get(wo.deviceId)?.name ?? "", wo.priority, wo.status, members.get(wo.assigneeId)?.name ?? "", wo.createdAt, wo.dueAt, wo.laborHours, wo.cost])
    );
    notify("Work order export downloaded", "info");
  };

  const boardColumns: { status: WOStatus; tint: string }[] = [
    { status: "Open", tint: "bg-blue-500" },
    { status: "In Progress", tint: "bg-brand" },
    { status: "On Hold", tint: "bg-amber-500" },
    { status: "Completed", tint: "bg-emerald-500" }
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Maintenance operations"
        title="Work Orders"
        description="Every corrective, preventive, calibration, and installation job across the equipment fleet — with SLA tracking and electronic sign-off."
        actions={
          <>
            <Button variant="secondary" onClick={async ()=>{ try{ await downloadPdf("work-orders","work-orders.pdf"); notify("PDF downloaded","success"); }catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}><Icon name="download" size={14}/> PDF</Button>
          <Button icon="download" onClick={exportCsv}>Export CSV</Button>
            <Button variant="primary" icon="plus" onClick={() => setModalOpen(true)} disabled={!canWrite}>New work order</Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Open", value: counts.active, hint: "active across all queues", icon: "wrench" as const, tone: "text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-400/10" },
          { label: "In progress", value: counts["In Progress"], hint: "technicians on the floor", icon: "activity" as const, tone: "text-brand dark:text-brand-100 bg-brand-50 dark:bg-brand-500/10" },
          { label: "SLA breached", value: breached.length, hint: "past response target", icon: "alert" as const, tone: "text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-400/10" },
          { label: "Completed", value: counts.Completed, hint: "signed and archived", icon: "checkCircle" as const, tone: "text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-400/10" }
        ].map((item) => (
          <Card key={item.label} className="flex items-center gap-3.5 p-4">
            <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", item.tone)}><Icon name={item.icon} size={19} /></span>
            <div>
              <div className="text-[21px] font-semibold leading-none tracking-[-0.03em] text-ink tabular">{item.value}</div>
              <div className="mt-1 text-[11px] font-semibold text-ink">{item.label}</div>
              <div className="text-[10px] text-muted">{item.hint}</div>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 pt-1 sm:px-5">
          <Tabs
            tabs={[
              { id: "active", label: "Active", count: counts.active },
              { id: "Open", label: "Open", count: counts.Open },
              { id: "In Progress", label: "In Progress", count: counts["In Progress"] },
              { id: "On Hold", label: "On Hold", count: counts["On Hold"] },
              { id: "Completed", label: "Completed", count: counts.Completed },
              { id: "all", label: "All", count: counts.all }
            ]}
            value={tab}
            onChange={setTab}
            className="border-b-0"
          />
          <div className="flex items-center gap-1 rounded-lg border border-line bg-raised p-0.5">
            <button onClick={() => setView("list")} className={cn("flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition", view === "list" ? "bg-surface text-ink shadow-sm" : "text-muted")}>
              <Icon name="list" size={13} /> List
            </button>
            <button onClick={() => setView("board")} className={cn("flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition", view === "board" ? "bg-surface text-ink shadow-sm" : "text-muted")}>
              <Icon name="columns" size={13} /> Board
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-raised/40 px-4 py-2.5 sm:px-5">
          <SearchInput value={query} onChange={setQuery} placeholder="Search work orders, devices, tags…" className="w-full sm:w-[260px]" />
          <Select value={type} onChange={(event) => setType(event.target.value)} className="w-full sm:w-[132px]">
            <option value="all">All types</option>
            {["Corrective", "Preventive", "Calibration", "Inspection", "Installation"].map((item) => <option key={item}>{item}</option>)}
          </Select>
          <Select value={priority} onChange={(event) => setPriority(event.target.value)} className="w-full sm:w-[128px]">
            <option value="all">All priorities</option>
            {["Critical", "High", "Medium", "Low"].map((item) => <option key={item}>{item}</option>)}
          </Select>
          <Select value={assignee} onChange={(event) => setAssignee(event.target.value)} className="w-full sm:w-[148px]">
            <option value="all">All assignees</option>
            {state.team.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
          </Select>
          <Select value={sort} onChange={(event) => setSort(event.target.value)} className="w-full sm:w-[136px]">
            <option value="priority">Priority</option>
            <option value="due">Due date</option>
            <option value="sla">SLA remaining</option>
            <option value="created">Newest</option>
          </Select>
          <span className="ml-auto text-[11px] text-muted">{filtered.length} result{filtered.length === 1 ? "" : "s"}</span>
        </div>

        {view === "list" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left">
              <thead>
                <tr className="border-b border-line text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                  <th className="px-5 py-2.5">Work order</th>
                  <th className="px-3 py-2.5">Device</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Priority</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Owner</th>
                  <th className="px-3 py-2.5">Due</th>
                  <th className="px-5 py-2.5 text-right">SLA</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((wo) => {
                  const device = devices.get(wo.deviceId);
                  const owner = members.get(wo.assigneeId);
                  const left = slaHoursLeft(wo);
                  return (
                    <tr key={wo.id} className="group border-b border-line/70 last:border-0 hover:bg-raised/50">
                      <td className="px-5 py-3">
                        <Link href={`/work-orders/${wo.id}`}>
                          <span className="block max-w-[310px] truncate text-[12.5px] font-semibold text-ink transition group-hover:text-brand">{wo.title}</span>
                          <span className="mt-0.5 block text-[10.5px] tabular text-muted">{wo.id} · {wo.description.slice(0, 58)}…</span>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block text-[11.5px] font-medium text-ink">{device?.name}</span>
                        <span className="block text-[10px] text-muted">{device?.tag}</span>
                      </td>
                      <td className="px-3 py-3 text-[11.5px] text-muted">{wo.type}</td>
                      <td className="px-3 py-3"><Badge tone={priorityTone(wo.priority)} dot>{wo.priority}</Badge></td>
                      <td className="px-3 py-3"><Badge tone={statusTone(wo.status)}>{wo.status}</Badge></td>
                      <td className="px-3 py-3">
                        <span className="flex items-center gap-2 text-[11.5px] text-ink">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-raised text-[9px] font-bold text-muted">{owner?.initials}</span>
                          {owner?.name.split(" ")[0]}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block text-[11.5px] font-medium text-ink">{fmtDate(wo.dueAt, { month: "short", day: "numeric" })}</span>
                        <span className="block text-[10px] text-muted">{wo.status === "Completed" ? "Closed" : dueLabel(wo.dueAt)}</span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {wo.status === "Completed" ? (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400"><Icon name="check" size={11} /> Met</span>
                        ) : (
                          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-semibold tabular",
                            left < 0 ? "bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300" : left < 8 ? "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
                          )}>
                            <Icon name="clock" size={11} /> {left < 0 ? `${Math.abs(Math.round(left))}h over` : `${Math.round(left)}h`}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <EmptyState
                icon="wrench"
                title="No work orders match those filters"
                description="Try clearing the search, or create a new work order for this queue."
                action={<Button variant="primary" icon="plus" onClick={() => setModalOpen(true)}>New work order</Button>}
              />
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 overflow-x-auto p-4 sm:grid-cols-2 xl:grid-cols-4">
            {boardColumns.map((column) => {
              const items = filtered.filter((wo) => wo.status === column.status);
              return (
                <div key={column.status} className="rounded-xl border border-line bg-raised/40 p-2.5">
                  <div className="mb-2 flex items-center gap-2 px-1">
                    <span className={cn("h-1.5 w-1.5 rounded-full", column.tint)} />
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{column.status}</span>
                    <span className="ml-auto rounded-full bg-surface px-1.5 py-0.5 text-[9.5px] font-bold text-muted ring-1 ring-line">{items.length}</span>
                  </div>
                  <div className="space-y-2">
                    {items.map((wo) => {
                      const device = devices.get(wo.deviceId);
                      const owner = members.get(wo.assigneeId);
                      return (
                        <div key={wo.id} className="group rounded-lg border border-line bg-surface p-3 shadow-sm transition hover:border-brand/30 hover:shadow-card">
                          <div className="flex items-start justify-between gap-2">
                            <Link href={`/work-orders/${wo.id}`} className="line-clamp-2 text-[11.5px] font-semibold leading-snug text-ink group-hover:text-brand">{wo.title}</Link>
                            <Badge tone={priorityTone(wo.priority)}>{wo.priority[0]}</Badge>
                          </div>
                          <div className="mt-1.5 text-[10px] text-muted">{device?.tag} · {device?.name}</div>
                          <div className="mt-2.5 flex items-center justify-between border-t border-line/70 pt-2">
                            <span className="flex items-center gap-1.5 text-[9.5px] text-muted"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-raised text-[8px] font-bold">{owner?.initials}</span>{owner?.name.split(" ")[0]}</span>
                            <span className={cn("text-[9.5px] font-semibold", slaHoursLeft(wo) < 0 ? "text-rose-600" : "text-muted")}>{slaHoursLeft(wo) < 0 ? "SLA over" : `${Math.round(slaHoursLeft(wo))}h`}</span>
                          </div>
                          {canWrite && wo.status === "Open" && (
                            <button
                              onClick={() => updateWorkOrder(wo.id, { status: "In Progress" })}
                              className="mt-2 flex w-full items-center justify-center gap-1 rounded-md bg-brand-50 py-1 text-[9.5px] font-bold text-brand-700 transition hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-100"
                            >
                              <Icon name="play" size={9} /> Start work
                            </button>
                          )}
                          {canWrite && wo.status === "In Progress" && (
                            <Link href={`/work-orders/${wo.id}`} className="mt-2 flex w-full items-center justify-center gap-1 rounded-md bg-emerald-50 py-1 text-[9.5px] font-bold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-300">
                              <Icon name="check" size={9} /> Continue & close
                            </Link>
                          )}
                        </div>
                      );
                    })}
                    {items.length === 0 && <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[10px] text-muted">Nothing here</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-muted">
        <span>Showing {filtered.length} of {scoped.length} work orders · {money(filtered.reduce((sum, wo) => sum + wo.cost, 0), true)} recorded cost</span>
        <span>Last synced just now · All timestamps local</span>
      </div>

      <WorkOrderModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
