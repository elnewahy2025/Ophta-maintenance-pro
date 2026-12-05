"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Badge, Button, Card, CardHeader, Progress } from "@/components/ui";
import { BarChart, Donut, LineChart, RingGauge, Sparkline } from "@/components/charts";
import { Icon, type IconName } from "@/components/icons";
import { useStore } from "@/lib/store";
import { deviceMap, isOpen, isOverduePm, metrics, memberMap, monthlyMaintenance, priorityTone, slaHoursLeft, statusTone } from "@/lib/selectors";
import { cn, dueLabel, money, relativeTime, downloadPdf } from "@/lib/utils";

type KpiCard = {
  key: string;
  label: string;
  icon: IconName;
  tone: "good" | "info" | "warn" | "purple";
  value: string;
  hint: string;
  delta: string;
  spark: number[];
  goodDelta: boolean;
};

export default function DashboardPage() {
  const { state, canWrite, generatePMWorkOrder, currentUser } = useStore();

  const firstName = currentUser.name.trim().split(/\s+/)[0] || currentUser.email;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const siteId = state.settings.activeSite;
  const scopedDevices = useMemo(() => state.devices.filter((device) => siteId === "all" || device.siteId === siteId), [state.devices, siteId]);
  const scopedIds = useMemo(() => new Set(scopedDevices.map((device) => device.id)), [scopedDevices]);
  const scoped = useMemo(
    () => ({
      ...state,
      devices: scopedDevices,
      workOrders: state.workOrders.filter((wo) => scopedIds.has(wo.deviceId)),
      pms: state.pms.filter((pm) => scopedIds.has(pm.deviceId)),
      parts: state.parts,
      compliance: state.compliance
    }),
    [state, scopedDevices, scopedIds]
  );

  const kpi = useMemo(() => metrics(scoped), [scoped]);
  const devices = useMemo(() => deviceMap(state), [state]);
  const members = useMemo(() => memberMap(state), [state]);
  const activeSite = state.sites.find((site) => site.id === siteId);

  const health = [
    { label: "Operational", value: scopedDevices.filter((device) => device.status === "Operational").length, color: "#12805C" },
    { label: "In maintenance", value: scopedDevices.filter((device) => device.status === "In Maintenance").length, color: "#C77D0A" },
    { label: "Fault", value: scopedDevices.filter((device) => device.status === "Fault").length, color: "#D93A4A" }
  ];

  const priorityQueue = useMemo(() => {
    const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    return kpi.open
      .slice()
      .sort((a, b) => order[a.priority] - order[b.priority] || slaHoursLeft(a) - slaHoursLeft(b))
      .slice(0, 6);
  }, [kpi.open]);

  const pmQueue = useMemo(
    () => scoped.pms.filter((pm) => pm.active).slice().sort((a, b) => new Date(a.nextDue).getTime() - new Date(b.nextDue).getTime()).slice(0, 5),
    [scoped.pms]
  );

  const lowStock = state.parts.filter((part) => part.stock < part.min);
  const audit = state.audit.slice(0, 5);
  const critical = kpi.slaBreaches.length + (kpi.overdueCount > 0 ? 1 : 0);
  const faultCount = scopedDevices.filter((device) => device.status === "Fault").length;

  const trend = useMemo(() => monthlyMaintenance(scoped, 6), [scoped]);
  const latest = trend.labels.length - 1;
  const previous = Math.max(0, latest - 1);
  const pctChange = (series: number[]) => {
    const before = series[previous] ?? 0;
    if (before === 0) return series[latest] > 0 ? 100 : 0;
    return ((series[latest] - before) / before) * 100;
  };
  const signed = (value: number, digits = 0) =>
    `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}`;
  const createdThisMonth = (trend.corrective[latest] ?? 0) + (trend.preventive[latest] ?? 0);
  const createdSeries = trend.corrective.map((value, index) => value + (trend.preventive[index] ?? 0));
  const highOpen = kpi.open.filter((wo) => wo.priority === "High").length;

  const cards: KpiCard[] = [
    {
      key: "uptime",
      label: "Fleet uptime",
      icon: "activity",
      tone: "good",
      value: `${kpi.uptime.toFixed(1)}%`,
      hint: `${scopedDevices.length} commissioned devices in scope`,
      delta: `${signed(pctChange(trend.uptime), 1)}%`,
      spark: trend.uptime,
      goodDelta: pctChange(trend.uptime) >= 0
    },
    {
      key: "open",
      label: "Open work orders",
      icon: "wrench",
      tone: "info",
      value: String(kpi.openCount),
      hint: `${kpi.criticalCount} critical · ${highOpen} high`,
      delta: `${createdThisMonth} new`,
      spark: createdSeries,
      goodDelta: true
    },
    {
      key: "pm",
      label: "PM compliance",
      icon: "calendar",
      tone: "warn",
      value: `${kpi.pmCompliance.toFixed(0)}%`,
      hint: `${kpi.overdueCount} schedule${kpi.overdueCount === 1 ? "" : "s"} overdue`,
      delta: `${signed(trend.compliance[latest] - trend.compliance[previous], 0)} pts`,
      spark: trend.compliance,
      goodDelta: trend.compliance[latest] >= trend.compliance[previous]
    },
    {
      key: "mttr",
      label: "Mean time to repair",
      icon: "clock",
      tone: "purple",
      value: `${kpi.mttr.toFixed(1)}h`,
      hint: "Target ≤ 6 hours",
      delta: `${signed(pctChange(trend.mttr), 1)}%`,
      spark: trend.mttr,
      goodDelta: pctChange(trend.mttr) <= 0
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            {activeSite ? activeSite.short : "All sites"} · Live operations
          </div>
          <h1 className="text-[27px] font-semibold leading-tight tracking-[-0.035em] text-ink">{greeting}, {firstName}</h1>
          <p className="mt-1 text-[13px] text-muted">
            <span suppressHydrationWarning>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</span>
            {" · "}Here is what needs your attention across {scopedDevices.length} commissioned devices.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button icon="download" onClick={async () => { try { await downloadPdf("analytics", "dashboard-snapshot.pdf"); } catch {} }} className="no-print">Export PDF</Button>
          <Link href="/work-orders">
            <Button variant="primary" icon="plus">New work order</Button>
          </Link>
        </div>
      </div>

      {critical > 0 && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-rose-200/80 bg-gradient-to-r from-[#FFF6F7] to-[#FFFBFB] px-4 py-3.5 dark:border-rose-400/20 dark:from-rose-400/[0.08] dark:to-transparent">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300">
            <Icon name="alert" size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-semibold text-ink">Service attention required</div>
            <div className="text-[11.5px] text-muted">
              {kpi.slaBreaches.length > 0 && <span>{kpi.slaBreaches.length} work order{kpi.slaBreaches.length > 1 ? "s" : ""} past SLA. </span>}
              {kpi.overdueCount > 0 && <span>{kpi.overdueCount} PM schedule{kpi.overdueCount > 1 ? "s" : ""} overdue. </span>}
              {faultCount > 0 && <span>{faultCount} device{faultCount === 1 ? "" : "s"} offline.</span>}
            </div>
          </div>
          <Link href="/work-orders" className="text-[12px] font-semibold text-rose-700 hover:underline dark:text-rose-300">Open queue →</Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((item) => {
          const value = item.value;
          return (
            <Card key={item.key} className="relative overflow-hidden p-5" hover>
              <div className="flex items-start justify-between gap-3">
                <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg",
                  item.tone === "good" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300",
                  item.tone === "info" && "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300",
                  item.tone === "warn" && "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300",
                  item.tone === "purple" && "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300"
                )}>
                  <Icon name={item.icon} size={18} />
                </div>
                <span className={cn("rounded-full px-2 py-1 text-[10.5px] font-bold tabular-nums",
                  item.goodDelta
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
                )}>{item.delta}</span>
              </div>
              <div className="mt-4 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">{item.label}</div>
              <div className="mt-1 flex items-end justify-between gap-2">
                <span className="text-[30px] font-semibold leading-none tracking-[-0.04em] text-ink tabular">{value}</span>
                <Sparkline values={item.spark} color={item.tone === "good" ? "#12805C" : item.tone === "info" ? "#2D6BFF" : item.tone === "warn" ? "#C77D0A" : "#7C5CFC"} />
              </div>
              <div className="mt-3 text-[11px] text-muted">{item.hint}</div>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Work order volume"
            subtitle="Corrective vs. preventive activity, rolling six months"
            action={
              <div className="flex items-center gap-3 text-[10.5px] text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#2D6BFF]" /> Corrective</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#0E7C86]" /> Preventive</span>
              </div>
            }
          />
          <div className="px-4 pb-4 pt-5 sm:px-5">
            <BarChart
              labels={trend.labels}
              series={[
                { name: "Corrective", color: "#2D6BFF", values: trend.corrective },
                { name: "Preventive", color: "#0E7C86", values: trend.preventive }
              ]}
              height={236}
            />
            <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-3 text-[11px] text-muted">
              <span><strong className="font-semibold text-ink">{createdThisMonth}</strong> work orders this month</span>
              <span className={trend.corrective[latest] <= trend.corrective[previous] ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>
                {Math.abs(pctChange(trend.corrective)) < 0.5
                  ? "No change in corrective volume vs last month"
                  : `${trend.corrective[latest] <= trend.corrective[previous] ? "↓" : "↑"} ${Math.abs(pctChange(trend.corrective)).toFixed(0)}% corrective vs last month`}
              </span>
              <Link href="/reports" className="ml-auto font-semibold text-brand hover:underline">Open analytics →</Link>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Fleet health" subtitle={`${scopedDevices.length} assets in scope`} action={<Link href="/assets" className="text-[11.5px] font-semibold text-brand hover:underline">View all</Link>} />
          <div className="flex items-center justify-center px-5 py-5">
            <Donut segments={health} centerLabel="Devices" centerValue={String(scopedDevices.length)} size={158} thickness={15} />
          </div>
          <div className="mx-5 mb-5 grid grid-cols-2 gap-2 border-t border-line pt-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Equipment uptime</div>
              <div className="mt-1 flex items-center gap-2 text-[19px] font-semibold tracking-[-0.02em] text-ink">
                {kpi.uptime.toFixed(1)}% <RingGauge value={kpi.uptime} size={34} color="#12805C" />
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">MTBF</div>
              <div className="mt-1 text-[19px] font-semibold tracking-[-0.02em] text-ink">{Math.round(kpi.mtbf).toLocaleString()}<span className="ml-1 text-[10px] font-medium text-muted">hrs</span></div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Priority queue"
            subtitle="Live work orders ranked by service risk and SLA"
            action={<Link href="/work-orders" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand hover:underline">All work orders <Icon name="arrowRight" size={13} /></Link>}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="border-b border-line bg-raised/60 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                  <th className="px-5 py-2.5">Work order</th>
                  <th className="px-3 py-2.5">Device</th>
                  <th className="px-3 py-2.5">Priority</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Owner</th>
                  <th className="px-5 py-2.5 text-right">SLA</th>
                </tr>
              </thead>
              <tbody>
                {priorityQueue.map((wo) => {
                  const device = devices.get(wo.deviceId);
                  const owner = members.get(wo.assigneeId);
                  const left = slaHoursLeft(wo);
                  return (
                    <tr key={wo.id} className="group border-b border-line/70 last:border-0 hover:bg-raised/50">
                      <td className="px-5 py-3">
                        <Link href={`/work-orders/${wo.id}`} className="block">
                          <span className="block text-[12.5px] font-semibold text-ink group-hover:text-brand">{wo.title}</span>
                          <span className="mt-0.5 block text-[10.5px] tabular text-muted">{wo.id} · {wo.type}</span>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block text-[11.5px] font-medium text-ink">{device?.name}</span>
                        <span className="block text-[10px] text-muted">{device?.tag}</span>
                      </td>
                      <td className="px-3 py-3"><Badge tone={priorityTone(wo.priority)} dot>{wo.priority}</Badge></td>
                      <td className="px-3 py-3"><Badge tone={statusTone(wo.status)}>{wo.status}</Badge></td>
                      <td className="px-3 py-3">
                        <span className="flex items-center gap-2 text-[11.5px] text-ink">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-raised text-[9px] font-bold text-muted">{owner?.initials}</span>
                          {owner?.name.split(" ")[0]}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-semibold tabular",
                          left < 0 ? "bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300" :
                          left < 4 ? "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" :
                          "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
                        )}>
                          <Icon name={left < 0 ? "alert" : "clock"} size={11} />
                          {left < 0 ? `${Math.abs(Math.round(left))}h over` : `${Math.round(left)}h left`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Preventive maintenance"
            subtitle={`${kpi.overdueCount} overdue · ${scoped.pms.filter((pm) => isOverduePm(pm)).length} in scope`}
            action={<Link href="/preventive" className="text-[11.5px] font-semibold text-brand hover:underline">Calendar</Link>}
          />
          <div className="divide-y divide-line/70">
            {pmQueue.map((pm) => {
              const device = devices.get(pm.deviceId);
              const overdue = isOverduePm(pm);
              return (
                <div key={pm.id} className="flex items-center gap-3 px-5 py-3">
                  <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", overdue ? "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" : "bg-brand-50 text-brand dark:bg-brand-500/10 dark:text-brand-100")}>
                    <Icon name="calendar" size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-semibold text-ink">{device?.name}</div>
                    <div className={cn("text-[10.5px]", overdue ? "font-medium text-rose-600 dark:text-rose-400" : "text-muted")}>{dueLabel(pm.nextDue)} · {pm.frequency}</div>
                  </div>
                  {canWrite && (
                    <button
                      onClick={() => generatePMWorkOrder(pm.id)}
                      title="Generate work order"
                      className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition hover:bg-raised hover:text-brand"
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {pmQueue.length === 0 && <div className="px-5 py-8 text-center text-[12px] text-muted">No PM schedules for this site.</div>}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title="Downtime trend" subtitle="Unplanned device hours per month" action={<Badge tone={trend.downtime[latest] <= trend.downtime[previous] ? "good" : "warn"}>{signed(pctChange(trend.downtime), 0)}% vs last month</Badge>} />
          <div className="px-4 pb-2 pt-4">
            <LineChart labels={trend.labels} values={trend.downtime} color="#D93A4A" height={170} unit="h" />
          </div>
          <div className="mx-5 mb-4 flex items-center justify-between border-t border-line pt-3 text-[11px] text-muted">
            <span>{trend.labels[latest]} total</span>
            <span className="font-semibold text-ink">{trend.downtime[latest]} hours</span>
          </div>
        </Card>

        <Card>
          <CardHeader title="Inventory alerts" subtitle={`${lowStock.length} items at or below reorder point`} action={<Link href="/inventory" className="text-[11.5px] font-semibold text-brand hover:underline">Inventory</Link>} />
          <div className="divide-y divide-line/70">
            {lowStock.slice(0, 4).map((part) => (
              <div key={part.id} className="flex items-center gap-3 px-5 py-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300">
                  <Icon name="box" size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium text-ink">{part.name}</div>
                  <div className="text-[10.5px] text-muted">{part.sku} · min {part.min} {part.unit}</div>
                </div>
                <div className="text-right">
                  <div className="text-[13px] font-semibold tabular text-rose-600 dark:text-rose-400">{part.stock}</div>
                  <div className="text-[9.5px] text-muted">in stock</div>
                </div>
              </div>
            ))}
            {lowStock.length === 0 && <div className="px-5 py-8 text-center text-[12px] text-muted">All stock levels healthy.</div>}
          </div>
        </Card>

        <Card className="lg:col-span-2 xl:col-span-1">
          <CardHeader title="Recent activity" subtitle="Signed, time-stamped audit trail" action={<Link href="/audit" className="text-[11.5px] font-semibold text-brand hover:underline">View log</Link>} />
          <div className="px-5 py-3">
            <div className="relative space-y-3.5 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-line">
              {audit.map((event) => (
                <div key={event.id} className="relative flex gap-3">
                  <span className={cn("z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-4 ring-surface",
                    event.type === "complete" && "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
                    event.type === "create" && "bg-blue-100 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300",
                    event.type === "approve" && "bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
                    event.type === "export" && "bg-slate-100 text-slate-600 dark:bg-slate-400/15 dark:text-slate-300",
                    event.type === "update" && "bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
                    event.type === "login" && "bg-slate-100 text-slate-600 dark:bg-slate-400/15 dark:text-slate-300",
                    event.type === "delete" && "bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300"
                  )}>
                    <Icon name={event.type === "complete" ? "check" : event.type === "create" ? "plus" : event.type === "approve" ? "shieldCheck" : event.type === "export" ? "download" : "edit"} size={12} />
                  </span>
                  <div className="min-w-0 flex-1 pb-0.5">
                    <div className="text-[11.5px] leading-snug text-ink"><span className="font-semibold">{event.actor}</span> {event.action.toLowerCase()} <span className="font-semibold">{event.target}</span></div>
                    <div className="mt-0.5 text-[10px] text-muted">{event.detail}</div>
                    <div className="mt-0.5 text-[9.5px] text-muted/70">{relativeTime(event.at)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-4 md:divide-x md:divide-y-0">
          {state.sites.map((site) => {
            const siteDevices = state.devices.filter((device) => device.siteId === site.id);
            const siteOpen = state.workOrders.filter((wo) => siteDevices.some((device) => device.id === wo.deviceId) && isOpen(wo)).length;
            return (
              <Link key={site.id} href="/assets" className="group px-5 py-4 transition hover:bg-raised/60">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[11.5px] font-semibold text-ink"><Icon name="building" size={14} className="text-muted" />{site.short}</span>
                  <Icon name="arrowUpRight" size={13} className="text-muted opacity-0 transition group-hover:opacity-100" />
                </div>
                <div className="mt-1 text-[10.5px] text-muted">{site.kind} · {siteDevices.length} devices</div>
                <div className="mt-3 flex items-center gap-2">
                  <Progress value={((siteDevices.length - siteDevices.filter((d) => d.status !== "Operational").length) / Math.max(1, siteDevices.length)) * 100} tone={siteOpen > 1 ? "warn" : "good"} className="flex-1" />
                  <span className="text-[10px] font-medium text-muted">{siteOpen} open</span>
                </div>
              </Link>
            );
          })}
          <div className="px-5 py-4">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Spend this month</div>
            <div className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-ink">{money(trend.cost[latest] ?? 0, true)}</div>
            <div className="mt-0.5 text-[10px] text-muted">Work order cost booked in {trend.labels[latest]}</div>
          </div>
        </div>
      </Card>
    </div>
  );
}
