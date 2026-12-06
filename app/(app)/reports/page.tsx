"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deviceMap, downtimeByDevice, isOpen, metrics, monthlyMaintenance, monthlySpendComposition, slaBreached } from "@/lib/selectors";
import { cn, downloadCsv, fmtDate, money, pct, downloadPdf } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, Progress, Select, Tabs } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { BarChart, Donut, HBar, LineChart, RingGauge } from "@/components/charts";
import type { AppState } from "@/lib/types";

const PERIODS = [
  { id: "6", label: "Last 6 months" },
  { id: "12", label: "Last 12 months" },
  { id: "quarter", label: "Last 3 months" }
];

function Kpi({ label, value, hint, icon, cls }: { label: string; value: string | number; hint: string; icon: IconName; cls: string }) {
  return (
    <Card className="flex items-center gap-3.5 p-4">
      <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", cls)}><Icon name={icon} size={19} /></span>
      <div>
        <div className="text-[20px] font-semibold leading-none tracking-[-0.03em] text-ink tabular">{value}</div>
        <div className="mt-1 text-[11px] font-semibold text-ink">{label}</div>
        <div className="text-[10px] text-muted">{hint}</div>
      </div>
    </Card>
  );
}

export default function ReportsPage() {
  const { state, notify } = useStore();
  const [tab, setTab] = useState("overview");
  const [period, setPeriod] = useState("6");

  const siteId = state.settings.activeSite;
  const devices = useMemo(() => deviceMap(state), [state]);

  const scoped = useMemo<AppState>(() => {
    if (siteId === "all") return state;
    const scopedDevices = state.devices.filter((device) => device.siteId === siteId);
    const ids = new Set(scopedDevices.map((device) => device.id));
    return {
      ...state,
      devices: scopedDevices,
      workOrders: state.workOrders.filter((wo) => ids.has(wo.deviceId)),
      pms: state.pms.filter((pm) => ids.has(pm.deviceId)),
      calibrations: state.calibrations.filter((cal) => ids.has(cal.deviceId)),
      tickets: state.tickets.filter((ticket) => (ticket.deviceId ? ids.has(ticket.deviceId) : false))
    };
  }, [state, siteId]);

  const m = useMemo(() => metrics(scoped), [scoped]);
  const activePms = scoped.pms.filter((pm) => pm.active);
  const completed = scoped.workOrders.filter((wo) => wo.status === "Completed");
  const slaTarget = 95;
  const openOrders = m.open.length;
  const slaAdherence = openOrders ? ((openOrders - m.slaBreaches.length) / openOrders) * 100 : 100;
  const pmScore = m.pmCompliance;
  const completionRate = scoped.workOrders.length ? (completed.length / scoped.workOrders.length) * 100 : 100;
  const totalCost = scoped.workOrders.reduce((sum, wo) => sum + wo.cost, 0);
  const laborHours = completed.reduce((sum, wo) => sum + wo.laborHours, 0);
  const avgCost = completed.length ? totalCost / completed.length : 0;
  const totalDowntime = scoped.workOrders.reduce((sum, wo) => sum + wo.downtimeHours, 0);

  const months = period === "12" ? 12 : period === "quarter" ? 3 : 6;
  const trend = useMemo(() => monthlyMaintenance(scoped, months), [scoped, months]);
  const spend = useMemo(() => monthlySpendComposition(scoped, months), [scoped, months]);
  const downtimeRows = useMemo(() => downtimeByDevice(scoped), [scoped]);

  const monthlyCounts = trend.labels;
  const correctiveSeries = trend.corrective;
  const preventiveSeries = trend.preventive;
  const complianceSeries = trend.compliance;
  const spendSeries = trend.cost;

  const statusSegments = useMemo(() => [
    { label: "Completed", value: scoped.workOrders.filter((wo) => wo.status === "Completed").length, color: "#12805C" },
    { label: "In progress", value: scoped.workOrders.filter((wo) => wo.status === "In Progress").length, color: "#2D6BFF" },
    { label: "Open", value: scoped.workOrders.filter((wo) => wo.status === "Open").length, color: "#0E7C86" },
    { label: "On hold", value: scoped.workOrders.filter((wo) => wo.status === "On Hold").length, color: "#C77D0A" },
    { label: "Cancelled", value: scoped.workOrders.filter((wo) => wo.status === "Cancelled").length, color: "#94A3B8" }
  ].filter((item) => item.value > 0), [scoped.workOrders]);

  const categoryRows = useMemo(() => {
    const map = new Map<string, { count: number; downtime: number; cost: number; correctiveCost: number; devices: number }>();
    scoped.devices.forEach((device) => {
      const entry = map.get(device.category) ?? { count: 0, downtime: 0, cost: 0, correctiveCost: 0, devices: 0 };
      entry.devices += 1;
      map.set(device.category, entry);
    });
    scoped.workOrders.forEach((wo) => {
      const device = devices.get(wo.deviceId);
      if (!device) return;
      const entry = map.get(device.category) ?? { count: 0, downtime: 0, cost: 0, correctiveCost: 0, devices: 0 };
      entry.count += 1;
      entry.downtime += wo.downtimeHours;
      entry.cost += wo.cost;
      if (wo.type === "Corrective") entry.correctiveCost += wo.cost;
      map.set(device.category, entry);
    });
    return [...map.entries()].map(([category, value]) => ({ category, ...value })).sort((a, b) => b.cost - a.cost);
  }, [scoped.devices, scoped.workOrders, devices]);

  const correctiveSpend = categoryRows.reduce((sum, row) => sum + row.correctiveCost, 0);
  const topCorrective = categoryRows.slice().sort((a, b) => b.correctiveCost - a.correctiveCost)[0];
  const insight = topCorrective && correctiveSpend > 0
    ? `${topCorrective.category} accounts for ${pct((topCorrective.correctiveCost / correctiveSpend) * 100, 0)} of corrective spend across ${topCorrective.count} work order${topCorrective.count === 1 ? "" : "s"} in this scope.`
    : "No corrective spend has been recorded for this scope yet.";

  const assetRows = useMemo(() => scoped.devices.map((device) => {
    const orders = scoped.workOrders.filter((wo) => wo.deviceId === device.id);
    const deviceDowntime = orders.reduce((sum, wo) => sum + wo.downtimeHours, 0);
    const cost = orders.reduce((sum, wo) => sum + wo.cost, 0);
    const corrective = orders.filter((wo) => wo.type === "Corrective").length;
    return { device, orders: orders.length, corrective, downtime: deviceDowntime, cost, open: orders.filter(isOpen).length };
  }).sort((a, b) => b.downtime - a.downtime), [scoped.devices, scoped.workOrders]);

  const technicianRows = useMemo(() => state.team.map((member) => {
    const orders = scoped.workOrders.filter((wo) => wo.assigneeId === member.id);
    const done = orders.filter((wo) => wo.status === "Completed");
    const hours = done.reduce((sum, wo) => sum + wo.laborHours, 0);
    return { member, orders, done: done.length, hours, utilization: member.utilization };
  }).sort((a, b) => b.done - a.done), [state.team, scoped.workOrders]);

  const exportCsv = () => {
    downloadCsv("optra-analytics-report.csv",
      ["Asset", "Tag", "Site", "Category", "Work orders", "Open", "Corrective", "Downtime hours", "Cost", "Status"],
      assetRows.map((row) => [
        row.device.name,
        row.device.tag,
        state.sites.find((site) => site.id === row.device.siteId)?.short ?? "",
        row.device.category,
        row.orders,
        row.open,
        row.corrective,
        row.downtime,
        row.cost,
        row.device.status
      ])
    );
    notify("Analytics report exported", "info");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Decision support"
        title="Reports & Analytics"
        description="Maintenance performance, financial exposure, asset reliability, and SLA adherence — scoped to your active site and ready for leadership review."
        actions={
          <>
            <Select value={period} onChange={(event) => setPeriod(event.target.value)} className="w-[170px]">
              {PERIODS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </Select>
            <Button icon="download" onClick={exportCsv}>Export CSV</Button>
            <Button variant="primary" icon="fileText" onClick={async () => { try { await downloadPdf("analytics", "analytics-summary.pdf"); } catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}>Download PDF</Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Uptime" value={pct(m.uptime, 1)} hint="equipment availability" icon="activity" cls="bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" />
        <Kpi label="PM compliance" value={pct(pmScore, 0)} hint={`${m.overdueCount} overdue schedules`} icon="calendar" cls={pmScore >= 90 ? "bg-teal-50 text-teal-600 dark:bg-teal-400/10 dark:text-teal-300" : "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300"} />
        <Kpi label="MTTR" value={`${m.mttr.toFixed(1)}h`} hint="mean time to repair" icon="clock" cls="bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" />
        <Kpi label="MTBF" value={`${Math.round(m.mtbf)}h`} hint="mean time between failures" icon="refresh" cls="bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300" />
        <Kpi label="SLA adherence" value={pct(slaAdherence, 0)} hint={`${m.slaBreaches.length} open breaches`} icon="shieldCheck" cls={slaAdherence >= 95 ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" : "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300"} />
        <Kpi label="Maintenance spend" value={money(totalCost, true)} hint={`${money(avgCost)} avg / job`} icon="database" cls="bg-slate-100 text-slate-600 dark:bg-slate-400/10 dark:text-slate-300" />
      </div>

      <Card>
        <div className="px-4 pt-1 sm:px-5">
          <Tabs
            tabs={[
              { id: "overview", label: "Executive overview" },
              { id: "maintenance", label: "Maintenance performance" },
              { id: "financial", label: "Financial" },
              { id: "operational", label: "Asset reliability" }
            ]}
            value={tab}
            onChange={setTab}
            className="border-b-0"
          />
        </div>

        {tab === "overview" && (
          <div className="grid grid-cols-1 gap-5 border-t border-line p-4 sm:p-5 xl:grid-cols-3">
            <div className="space-y-4 xl:col-span-2">
              <Card className="shadow-none">
                <CardHeader title="Work order volume" subtitle={`Corrective vs preventive — last ${months} months`} action={<Badge tone="info">Trend</Badge>} />
                <div className="px-4 py-4">
                  <BarChart
                    labels={monthlyCounts}
                    series={[
                      { name: "Corrective", color: "#D93A4A", values: correctiveSeries },
                      { name: "Preventive", color: "#0E7C86", values: preventiveSeries }
                    ]}
                    height={220}
                  />
                </div>
              </Card>
              <Card className="shadow-none">
                <CardHeader title="PM compliance trend" subtitle="Preventive work orders completed by due date" />
                <div className="px-4 py-4">
                  <LineChart labels={monthlyCounts} values={complianceSeries} color="#12805C" height={190} unit="%" />
                </div>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="shadow-none p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">Reliability score</div>
                    <div className="mt-1 text-[13px] font-semibold text-ink">Equipment availability</div>
                  </div>
                  <RingGauge value={m.uptime} size={80} color={m.uptime >= 95 ? "#12805C" : "#C77D0A"} />
                </div>
                <div className="space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-[10.5px]"><span className="font-medium text-ink">PM compliance</span><span className="font-semibold tabular text-muted">{pct(pmScore, 0)}</span></div>
                    <Progress value={pmScore} tone={pmScore >= 90 ? "good" : "warn"} />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[10.5px]"><span className="font-medium text-ink">SLA adherence</span><span className="font-semibold tabular text-muted">{pct(slaAdherence, 0)}</span></div>
                    <Progress value={slaAdherence} tone={slaAdherence >= slaTarget ? "good" : "danger"} />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[10.5px]"><span className="font-medium text-ink">Completion rate</span><span className="font-semibold tabular text-muted">{pct(completionRate, 0)}</span></div>
                    <Progress value={completionRate} tone="info" />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[10.5px]"><span className="font-medium text-ink">Schedule attainment</span><span className="font-semibold tabular text-muted">{pct(activePms.length ? (activePms.length - m.overdueCount) / activePms.length * 100 : 100, 0)}</span></div>
                    <Progress value={activePms.length ? (activePms.length - m.overdueCount) / activePms.length * 100 : 100} tone="good" />
                  </div>
                </div>
              </Card>

              <Card className="shadow-none">
                <CardHeader title="Work order mix" subtitle="Current portfolio" />
                <div className="px-4 py-4">
                  <Donut segments={statusSegments} size={138} thickness={13} centerLabel="Orders" centerValue={String(scoped.workOrders.length)} />
                </div>
              </Card>
            </div>

            <div className="xl:col-span-3">
              <Card className="shadow-none">
                <CardHeader title="Top downtime contributors" subtitle="Hours of equipment downtime by asset" action={<Link href="/assets" className="text-[11.5px] font-semibold text-brand hover:underline">Asset registry</Link>} />
                <div className="grid grid-cols-1 gap-4 px-5 py-4 md:grid-cols-2">
                  {downtimeRows.slice(0, 6).map((row) => (
                    <HBar key={row.id} label={row.name} value={row.hours} max={Math.max(1, ...downtimeRows.map((item) => item.hours))} color="#D93A4A" suffix="h" />
                  ))}
                  {downtimeRows.length === 0 && <div className="text-[12px] text-muted">No downtime recorded for this site.</div>}
                </div>
              </Card>
            </div>
          </div>
        )}

        {tab === "maintenance" && (
          <div className="grid grid-cols-1 gap-5 border-t border-line p-4 sm:p-5 xl:grid-cols-2">
            <Card className="shadow-none">
              <CardHeader title="Corrective vs preventive" subtitle="Maintenance strategy balance" />
              <div className="px-4 py-4">
                <BarChart labels={monthlyCounts} series={[
                  { name: "Corrective", color: "#D93A4A", values: correctiveSeries },
                  { name: "Preventive", color: "#0E7C86", values: preventiveSeries }
                ]} height={230} />
              </div>
            </Card>
            <Card className="shadow-none">
              <CardHeader title="PM compliance" subtitle="Preventive work orders completed by due date — target 90%" />
              <div className="px-4 py-4">
                <LineChart labels={monthlyCounts} values={complianceSeries} color="#12805C" height={230} unit="%" />
              </div>
            </Card>
            <Card className="shadow-none">
              <CardHeader title="SLA performance" subtitle="Open work orders against response targets" />
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-line text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
                      <th className="px-5 py-2">Priority</th>
                      <th className="px-3 py-2">Open</th>
                      <th className="px-3 py-2">Breached</th>
                      <th className="px-5 py-2">Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {["Critical", "High", "Medium", "Low"].map((priority) => {
                      const orders = m.open.filter((wo) => wo.priority === priority);
                      const breached = orders.filter(slaBreached).length;
                      const target = priority === "Critical" ? state.settings.slaCritical : priority === "High" ? state.settings.slaHigh : priority === "Medium" ? state.settings.slaMedium : state.settings.slaLow;
                      return (
                        <tr key={priority} className="border-b border-line/70 last:border-0">
                          <td className="px-5 py-2.5"><Badge tone={priority === "Critical" ? "danger" : priority === "High" ? "warn" : priority === "Medium" ? "info" : "neutral"}>{priority}</Badge></td>
                          <td className="px-3 py-2.5 text-[11px] tabular text-ink">{orders.length}</td>
                          <td className={cn("px-3 py-2.5 text-[11px] font-semibold tabular", breached > 0 ? "text-rose-600" : "text-emerald-600")}>{breached}</td>
                          <td className="px-5 py-2.5 text-[10.5px] text-muted">{target}h response</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card className="shadow-none">
              <CardHeader title="Technician productivity" subtitle="Completed jobs and labor hours" />
              <div className="divide-y divide-line/70">
                {technicianRows.slice(0, 5).map(({ member, done, hours, orders }) => (
                  <div key={member.id} className="flex items-center gap-3 px-5 py-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-[9px] font-bold text-brand dark:bg-brand-500/10 dark:text-brand-100">{member.initials}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-medium text-ink">{member.name}</div>
                      <div className="text-[9.5px] text-muted">{orders.length} assigned · {done} complete</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] font-semibold tabular text-ink">{hours.toFixed(1)}h</div>
                      <div className="text-[9px] text-muted">labor</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {tab === "financial" && (
          <div className="grid grid-cols-1 gap-5 border-t border-line p-4 sm:p-5 xl:grid-cols-3">
            <Card className="shadow-none xl:col-span-2">
              <CardHeader title="Maintenance spend trend" subtitle={`Work order cost booked per month — last ${months} months`} />
              <div className="px-4 py-4">
                <LineChart labels={monthlyCounts} values={spendSeries} color="#2D6BFF" height={220} unit=" USD" />
              </div>
            </Card>
            <Card className="shadow-none">
              <CardHeader title="Spend composition" subtitle={`Work order cost by type — last ${months} months`} />
              <div className="px-4 py-4">
                {spend.length > 0 ? (
                  <Donut segments={spend.map((item) => ({ label: item.name, value: item.value, color: item.color }))} size={150} thickness={14} centerLabel="Total" centerValue={money(spend.reduce((sum, item) => sum + item.value, 0), true)} />
                ) : (
                  <div className="py-10 text-center text-[11.5px] text-muted">No work order spend recorded in this period.</div>
                )}
              </div>
            </Card>

            <Card className="shadow-none xl:col-span-2">
              <CardHeader title="Cost by asset category" subtitle="Corrective and preventive spend" />
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left">
                  <thead>
                    <tr className="border-b border-line text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
                      <th className="px-5 py-2">Category</th>
                      <th className="px-3 py-2">Assets</th>
                      <th className="px-3 py-2">Work orders</th>
                      <th className="px-3 py-2">Downtime</th>
                      <th className="px-5 py-2 text-right">Spend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categoryRows.map((row) => (
                      <tr key={row.category} className="border-b border-line/70 last:border-0">
                        <td className="px-5 py-2.5 text-[11px] font-medium text-ink">{row.category}</td>
                        <td className="px-3 py-2.5 text-[10.5px] tabular text-muted">{row.devices}</td>
                        <td className="px-3 py-2.5 text-[10.5px] tabular text-muted">{row.count}</td>
                        <td className="px-3 py-2.5 text-[10.5px] tabular text-muted">{row.downtime}h</td>
                        <td className="px-5 py-2.5 text-right text-[10.5px] font-semibold tabular text-ink">{money(row.cost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="space-y-4">
              <Card className="shadow-none p-5">
                <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">Cost efficiency</div>
                <div className="mt-3 space-y-3">
                  <div className="flex items-center justify-between text-[11px]"><span className="text-muted">Spend per asset</span><span className="font-semibold tabular text-ink">{money(scoped.devices.length ? totalCost / scoped.devices.length : 0)}</span></div>
                  <div className="flex items-center justify-between text-[11px]"><span className="text-muted">Cost per completed job</span><span className="font-semibold tabular text-ink">{money(avgCost)}</span></div>
                  <div className="flex items-center justify-between text-[11px]"><span className="text-muted">Downtime hours</span><span className="font-semibold tabular text-ink">{totalDowntime.toFixed(1)}h</span></div>
                  <div className="flex items-center justify-between text-[11px]"><span className="text-muted">Labor hours</span><span className="font-semibold tabular text-ink">{laborHours.toFixed(1)}h</span></div>
                  <div className="flex items-center justify-between border-t border-line pt-3 text-[11px]"><span className="text-muted">Contract coverage</span><span className="font-semibold tabular text-ink">{state.contracts.filter((contract) => contract.status === "Active").length} active</span></div>
                </div>
              </Card>
              <Card className="shadow-none p-5">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-muted"><Icon name="sparkles" size={13} /> Insight</div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                  {insight} Preventive completion above 90% reduces unplanned corrective load, but no savings figure is assumed until measured.
                </p>
              </Card>
            </div>
          </div>
        )}

        {tab === "operational" && (
          <div className="border-t border-line">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <div className="text-[11px] text-muted">{assetRows.length} commissioned assets · sorted by downtime</div>
              <Button size="sm" icon="download" onClick={exportCsv}>Export asset table</Button>
            </div>
            <div className="overflow-x-auto border-t border-line">
              <table className="w-full min-w-[900px] text-left">
                <thead>
                  <tr className="border-b border-line bg-raised/40 text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-5 py-2">Asset</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Work orders</th>
                    <th className="px-3 py-2">Corrective</th>
                    <th className="px-3 py-2">Downtime</th>
                    <th className="px-3 py-2">Spend</th>
                    <th className="px-5 py-2">Next PM</th>
                  </tr>
                </thead>
                <tbody>
                  {assetRows.map((row) => (
                    <tr key={row.device.id} className="border-b border-line/70 last:border-0 hover:bg-raised/50">
                      <td className="px-5 py-2.5">
                        <Link href={`/assets/${row.device.id}`} className="text-[11px] font-semibold text-ink hover:text-brand">{row.device.name}</Link>
                        <div className="text-[9.5px] text-muted">{row.device.tag} · {row.device.category}</div>
                      </td>
                      <td className="px-3 py-2.5"><Badge tone={row.device.status === "Operational" ? "good" : row.device.status === "Fault" ? "danger" : "warn"} dot>{row.device.status}</Badge></td>
                      <td className="px-3 py-2.5 text-[10.5px] tabular text-muted">{row.orders} {row.open > 0 && <span className="text-amber-600">({row.open} open)</span>}</td>
                      <td className="px-3 py-2.5 text-[10.5px] tabular text-muted">{row.corrective}</td>
                      <td className={cn("px-3 py-2.5 text-[10.5px] font-medium tabular", row.downtime > 4 ? "text-rose-600" : "text-muted")}>{row.downtime}h</td>
                      <td className="px-3 py-2.5 text-[10.5px] tabular text-ink">{money(row.cost)}</td>
                      <td className="px-5 py-2.5 text-[10.5px] text-muted">{fmtDate(row.device.nextPm)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {assetRows.length === 0 && <EmptyState icon="chart" title="No assets in scope" description="Select another site to view analytics." />}
            </div>
          </div>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Report library" subtitle="Prebuilt exports for leadership and surveyors" action={<Badge tone="info">{PERIODS.find((item) => item.id === period)?.label}</Badge>} />
          <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2">
            {[
              { title: "PM compliance report", detail: "Schedules, completion and overdue exposure", icon: "calendar" as IconName, report: "pm", file: "pm-compliance.pdf" },
              { title: "Work order register", detail: "All corrective and preventive jobs", icon: "wrench" as IconName, report: "work-orders", file: "work-order-register.pdf" },
              { title: "Asset lifecycle report", detail: "Age, warranty, downtime and cost", icon: "monitor" as IconName, report: "devices", file: "asset-lifecycle.pdf" },
              { title: "Calibration evidence", detail: "Certificates, standards and expiry", icon: "target" as IconName, report: "calibration", file: "calibration-evidence.pdf" },
              { title: "Vendor performance", detail: "Response, SLA and contract value", icon: "truck" as IconName, report: "vendors", file: "vendor-performance.pdf" },
              { title: "Audit trail extract", detail: "Signed change history for surveyors", icon: "history" as IconName, report: "audit", file: "audit-trail.pdf" }
            ].map((report) => (
              <button key={report.title} onClick={async () => { try { await downloadPdf(report.report, report.file); notify(`${report.title} downloaded`, "success"); } catch (e: any) { notify(e?.message || "Could not generate PDF", "error"); } }} className="flex items-start gap-2.5 rounded-lg border border-line p-3 text-left transition hover:border-brand/30 hover:bg-raised/50">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised text-muted"><Icon name={report.icon} size={15} /></span>
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-semibold text-ink">{report.title}</span>
                  <span className="block text-[10px] leading-relaxed text-muted">{report.detail}</span>
                </span>
              </button>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Scope & assumptions" subtitle="How these metrics are calculated" />
          <div className="space-y-3 px-5 py-4 text-[11px] leading-relaxed text-muted">
            <div className="flex gap-2"><Icon name="info" size={14} className="mt-0.5 shrink-0 text-brand" /><span><strong className="text-ink">Uptime</strong> is derived from recorded downtime against a 30-day, 8-hour operating capacity per commissioned asset.</span></div>
            <div className="flex gap-2"><Icon name="info" size={14} className="mt-0.5 shrink-0 text-brand" /><span><strong className="text-ink">MTTR</strong> uses the elapsed time between work order creation and completion. <strong className="text-ink">MTBF</strong> divides total usage hours by corrective events.</span></div>
            <div className="flex gap-2"><Icon name="info" size={14} className="mt-0.5 shrink-0 text-brand" /><span><strong className="text-ink">SLA adherence</strong> counts open work orders whose response target has not yet elapsed. Completed orders are excluded from breach counts.</span></div>
            <div className="flex gap-2"><Icon name="info" size={14} className="mt-0.5 shrink-0 text-brand" /><span>All figures respect the site filter in the workspace header. Export any view to CSV for offline analysis.</span></div>
          </div>
        </Card>
      </div>
    </div>
  );
}
