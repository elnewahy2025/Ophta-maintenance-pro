import type { AppState, Device, PMSchedule, WorkOrder } from "./types";
import { daysUntil } from "./utils";

export function deviceMap(state: AppState): Map<string, Device> {
  return new Map(state.devices.map((device) => [device.id, device]));
}

export function memberMap(state: AppState) {
  return new Map(state.team.map((member) => [member.id, member]));
}

export function partMap(state: AppState) {
  return new Map(state.parts.map((part) => [part.id, part]));
}

export function siteMap(state: AppState) {
  return new Map(state.sites.map((site) => [site.id, site]));
}

export function vendorMap(state: AppState) {
  return new Map(state.vendors.map((vendor) => [vendor.id, vendor]));
}

export function isOpen(wo: WorkOrder) {
  return wo.status === "Open" || wo.status === "In Progress" || wo.status === "On Hold";
}

export function isOverduePm(pm: PMSchedule) {
  return pm.active && daysUntil(pm.nextDue) < 0;
}

export function slaHoursLeft(wo: WorkOrder): number {
  const elapsed = (Date.now() - new Date(wo.createdAt).getTime()) / 3_600_000;
  return wo.slaHours - elapsed;
}

export function slaBreached(wo: WorkOrder): boolean {
  return isOpen(wo) && slaHoursLeft(wo) < 0;
}

export function metrics(state: AppState) {
  const open = state.workOrders.filter(isOpen);
  const activePms = state.pms.filter((pm) => pm.active);
  const overdue = activePms.filter(isOverduePm);
  const completed = state.workOrders.filter((wo) => wo.status === "Completed" && wo.completedAt);
  const mttr =
    completed.length === 0
      ? 0
      : completed.reduce((sum, wo) => sum + (new Date(wo.completedAt as string).getTime() - new Date(wo.createdAt).getTime()) / 3_600_000, 0) / completed.length;
  const downtime = state.workOrders.reduce((sum, wo) => sum + wo.downtimeHours, 0);
  const capacity = Math.max(1, state.devices.filter((device) => device.status !== "Retired").length) * 30 * 8;
  const uptime = Math.max(0, 100 - (downtime / capacity) * 100);
  const pmCompliance = activePms.length === 0 ? 100 : ((activePms.length - overdue.length) / activePms.length) * 100;
  const spend = state.workOrders.reduce((sum, wo) => sum + wo.cost, 0);
  const critical = open.filter((wo) => wo.priority === "Critical");
  const sla = open.filter(slaBreached);
  const lowStock = state.parts.filter((part) => part.stock < part.min);
  const expiringContracts = state.contracts.filter((contract) => {
    const days = daysUntil(contract.end);
    return days >= 0 && days <= 45;
  });
  const warrantyExpiring = state.devices.filter((device) => {
    const days = daysUntil(device.warrantyEnd);
    return days >= 0 && days <= 60;
  });
  const failureRate = state.devices.length ? (state.workOrders.filter((wo) => wo.type === "Corrective").length / state.devices.length) * 100 : 0;
  const totalUsage = state.devices.reduce((sum, device) => sum + device.usageHours, 0);
  const correctiveCount = Math.max(1, state.workOrders.filter((wo) => wo.type === "Corrective").length);
  const mtbf = totalUsage / correctiveCount;
  return {
    open,
    openCount: open.length,
    critical,
    criticalCount: critical.length,
    overduePms: overdue,
    overdueCount: overdue.length,
    pmCompliance,
    uptime,
    mttr,
    mtbf,
    spend,
    slaBreaches: sla,
    lowStock,
    expiringContracts,
    warrantyExpiring,
    failureRate,
    completed
  };
}

export type MonthBucket = {
  key: string;
  label: string;
  start: number;
  end: number;
};

export function monthBuckets(months: number, now = new Date()): MonthBucket[] {
  const buckets: MonthBucket[] = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const start = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - offset + 1, 1);
    buckets.push({
      key: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`,
      label: start.toLocaleDateString("en-US", { month: "short" }),
      start: start.getTime(),
      end: end.getTime()
    });
  }
  return buckets;
}

function inBucket(iso: string | undefined, bucket: MonthBucket): boolean {
  if (!iso) return false;
  const time = new Date(iso).getTime();
  return time >= bucket.start && time < bucket.end;
}

/** Real month-over-month series derived from work orders, not placeholder trends. */
export function monthlyMaintenance(state: AppState, months: number) {
  const buckets = monthBuckets(months);
  const trend = {
    labels: buckets.map((bucket) => bucket.label),
    corrective: [] as number[],
    preventive: [] as number[],
    downtime: [] as number[],
    cost: [] as number[],
    compliance: [] as number[],
    uptime: [] as number[],
    mttr: [] as number[]
  };
  const commissioned = Math.max(1, state.devices.filter((device) => device.status !== "Retired").length);

  for (const bucket of buckets) {
    const created = state.workOrders.filter((wo) => inBucket(wo.createdAt, bucket));
    const due = state.workOrders.filter((wo) => wo.type === "Preventive" && inBucket(wo.dueAt, bucket));
    const onTime = due.filter(
      (wo) => wo.completedAt && new Date(wo.completedAt).getTime() <= new Date(wo.dueAt).getTime()
    ).length;
    const repaired = state.workOrders.filter((wo) => wo.completedAt && inBucket(wo.completedAt, bucket));
    const downtime = created.reduce((sum, wo) => sum + wo.downtimeHours, 0);
    const repairHours = repaired.reduce(
      (sum, wo) =>
        sum + (new Date(wo.completedAt as string).getTime() - new Date(wo.createdAt).getTime()) / 3_600_000,
      0
    );

    trend.corrective.push(created.filter((wo) => wo.type === "Corrective").length);
    trend.preventive.push(created.filter((wo) => wo.type === "Preventive").length);
    trend.downtime.push(Number(downtime.toFixed(1)));
    trend.cost.push(created.reduce((sum, wo) => sum + wo.cost, 0));
    trend.compliance.push(due.length ? Number(((onTime / due.length) * 100).toFixed(1)) : 100);
    trend.uptime.push(Number(Math.max(0, 100 - (downtime / (commissioned * 30 * 8)) * 100).toFixed(1)));
    trend.mttr.push(repaired.length ? Number((repairHours / repaired.length).toFixed(1)) : 0);
  }

  return trend;
}

const SPEND_COLORS: Record<string, string> = {
  Corrective: "#D93A4A",
  Preventive: "#0E7C86",
  Calibration: "#C77D0A",
  Inspection: "#2D6BFF",
  Installation: "#7C5CFC"
};

/** Work order spend booked in the selected window, grouped by maintenance type. */
export function monthlySpendComposition(state: AppState, months: number) {
  const buckets = monthBuckets(months);
  const start = buckets[0]?.start ?? 0;
  const end = buckets[buckets.length - 1]?.end ?? 0;
  const totals = new Map<string, number>();
  state.workOrders.forEach((wo) => {
    const time = new Date(wo.createdAt).getTime();
    if (time < start || time >= end || wo.cost <= 0) return;
    totals.set(wo.type, (totals.get(wo.type) ?? 0) + wo.cost);
  });
  return [...totals.entries()]
    .map(([name, value]) => ({ name, value, color: SPEND_COLORS[name] ?? "#94A3B8" }))
    .sort((a, b) => b.value - a.value);
}

export function downtimeByDevice(state: AppState) {
  const map = deviceMap(state);
  const totals = new Map<string, number>();
  state.workOrders.forEach((wo) => totals.set(wo.deviceId, (totals.get(wo.deviceId) ?? 0) + wo.downtimeHours));
  return [...totals.entries()]
    .map(([deviceId, hours]) => ({ name: map.get(deviceId)?.name ?? deviceId, id: deviceId, hours }))
    .filter((row) => row.hours > 0)
    .sort((a, b) => b.hours - a.hours)
    .slice(0, 6);
}

export function statusTone(status: string): "good" | "warn" | "danger" | "info" | "neutral" {
  switch (status) {
    case "Operational":
    case "Completed":
    case "Pass":
    case "Valid":
    case "Active":
    case "Available":
    case "Closed":
      return "good";
    case "In Maintenance":
    case "In Progress":
    case "Acknowledged":
    case "Adjusted":
    case "Expiring":
    case "Triaged":
    case "Open":
    case "On Job":
      return "info";
    case "On Hold":
    case "Medium":
    case "New":
    case "Due":
      return "warn";
    case "Resolved":
    case "Converted":
      return "good";
    case "Fault":
    case "Critical":
    case "Fail":
    case "Expired":
    case "High":
      return "danger";
    case "Low":
      return "neutral";
    default:
      return "neutral";
  }
}

export function priorityTone(priority: string): "danger" | "warn" | "info" | "neutral" {
  switch (priority) {
    case "Critical": return "danger";
    case "High": return "warn";
    case "Medium": return "info";
    default: return "neutral";
  }
}
