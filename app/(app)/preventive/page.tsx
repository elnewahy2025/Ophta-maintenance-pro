"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deviceMap, isOverduePm, memberMap, siteMap } from "@/lib/selectors";
import type { PMFrequency } from "@/lib/types";
import { cn, daysUntil, dateOnly, downloadCsv, dueLabel, fmtDate, today, downloadPdf } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, PageHeader, Progress, SearchInput, Select, Tabs, Textarea } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";

const FREQUENCIES: PMFrequency[] = ["Monthly", "Quarterly", "Semi-annual", "Annual", "Biennial"];

function monthLabel(date: Date) {
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function NewPMModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, addPM, notify, canWrite } = useStore();
  const [deviceId, setDeviceId] = useState(state.devices[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [frequency, setFrequency] = useState<PMFrequency>("Semi-annual");
  const [lastDone, setLastDone] = useState(today());
  const [nextDue, setNextDue] = useState("");
  const [assigneeId, setAssigneeId] = useState(state.team[1]?.id ?? "");
  const [estimatedHours, setEstimatedHours] = useState(2);
  const [checklist, setChecklist] = useState("Inspect and clean optics\nVerify calibration\nCheck electrical safety\nService sign-off");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!title.trim() || !deviceId) return notify("Add a title and select a device", "warning");
    addPM({
      deviceId,
      title: title.trim(),
      frequency,
      lastDone,
      nextDue: nextDue || lastDone,
      assigneeId,
      checklist: checklist.split("\n").map((line) => line.trim()).filter(Boolean),
      active: true,
      estimatedHours
    });
    onClose();
    setTitle("");
  };

  return (
    <Modal open={open} onClose={onClose} title="New preventive maintenance schedule" subtitle="Recurring PM is generated from OEM recommendations and service risk." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="plus" onClick={submit}>Create schedule</Button></>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Schedule title" required className="sm:col-span-2"><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Compressor six-month service" /></Field>
        <Field label="Device" required>
          <Select value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
            {state.devices.filter((device) => device.status !== "Retired").map((device) => <option key={device.id} value={device.id}>{device.tag} · {device.name}</option>)}
          </Select>
        </Field>
        <Field label="Frequency">
          <Select value={frequency} onChange={(event) => setFrequency(event.target.value as PMFrequency)}>
            {FREQUENCIES.map((item) => <option key={item}>{item}</option>)}
          </Select>
        </Field>
        <Field label="Last performed"><Input type="date" value={lastDone} onChange={(event) => setLastDone(event.target.value)} /></Field>
        <Field label="Next due"><Input type="date" value={nextDue} onChange={(event) => setNextDue(event.target.value)} /></Field>
        <Field label="Assigned technician">
          <Select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
            {state.team.map((member) => <option key={member.id} value={member.id}>{member.name} — {member.role}</option>)}
          </Select>
        </Field>
        <Field label="Estimated hours"><Input type="number" min={0.5} step={0.5} value={estimatedHours} onChange={(event) => setEstimatedHours(Number(event.target.value))} /></Field>
        <Field label="PM checklist (one item per line)" className="sm:col-span-2">
          <Textarea value={checklist} onChange={(event) => setChecklist(event.target.value)} className="min-h-[120px] font-mono text-[12px]" />
        </Field>
      </form>
    </Modal>
  );
}

export default function PreventivePage() {
  const { state, canWrite, completePM, generatePMWorkOrder, notify } = useStore();
  const [tab, setTab] = useState("calendar");
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState(today());
  const [query, setQuery] = useState("");
  const [frequency, setFrequency] = useState("all");
  const [assignee, setAssignee] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);

  const siteId = state.settings.activeSite;
  const scopedDevices = useMemo(() => state.devices.filter((device) => siteId === "all" || device.siteId === siteId), [state.devices, siteId]);
  const deviceIds = useMemo(() => new Set(scopedDevices.map((device) => device.id)), [scopedDevices]);
  const scopedPms = useMemo(() => state.pms.filter((pm) => deviceIds.has(pm.deviceId)), [state.pms, deviceIds]);
  const devices = useMemo(() => deviceMap(state), [state]);
  const members = useMemo(() => memberMap(state), [state]);
  const sites = useMemo(() => siteMap(state), [state]);

  const active = scopedPms.filter((pm) => pm.active);
  const overdue = active.filter(isOverduePm);
  const dueSoon = active.filter((pm) => { const days = daysUntil(pm.nextDue); return days >= 0 && days <= 14; });
  const compliance = active.length ? ((active.length - overdue.length) / active.length) * 100 : 100;
  const estHours = active.reduce((sum, pm) => sum + pm.estimatedHours, 0);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return active.filter((pm) => {
      const device = devices.get(pm.deviceId);
      const matchText = !text || `${pm.id} ${pm.title} ${device?.name ?? ""} ${device?.tag ?? ""}`.toLowerCase().includes(text);
      return matchText && (frequency === "all" || pm.frequency === frequency) && (assignee === "all" || pm.assigneeId === assignee);
    }).sort((a, b) => new Date(a.nextDue).getTime() - new Date(b.nextDue).getTime());
  }, [active, query, frequency, assignee, devices]);

  const weeks = useMemo(() => {
    const first = startOfMonth(cursor);
    const offset = (first.getDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - offset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      const key = dateOnly(date);
      return { date, key, inMonth: date.getMonth() === cursor.getMonth(), pms: active.filter((pm) => pm.nextDue === key) };
    });
  }, [cursor, active]);

  const selected = active.filter((pm) => pm.nextDue === selectedDay);

  const exportCsv = () => {
    downloadCsv("optra-pm-schedule.csv",
      ["ID", "Title", "Device", "Site", "Frequency", "Last done", "Next due", "Technician", "Estimated hours", "Status"],
      filtered.map((pm) => {
        const device = devices.get(pm.deviceId);
        return [pm.id, pm.title, device?.name ?? "", sites.get(device?.siteId ?? "")?.short ?? "", pm.frequency, pm.lastDone, pm.nextDue, members.get(pm.assigneeId)?.name ?? "", pm.estimatedHours, isOverduePm(pm) ? "Overdue" : "Scheduled"];
      })
    );
    notify("PM schedule exported", "info");
  };

  const workload = useMemo(() => state.team.map((member) => {
    const pms = active.filter((pm) => pm.assigneeId === member.id);
    return { member, pms, hours: pms.reduce((sum, pm) => sum + pm.estimatedHours, 0) };
  }).sort((a, b) => b.hours - a.hours), [state.team, active]);

  return (
    <div>
      <PageHeader
        title="Preventive maintenance"
        description="OEM-aligned PM schedules, compliance forecasting, and one-click dispatch from plan to work order."
        actions={
          <div className="flex items-center gap-2">
            <Button icon="download" onClick={async()=>{try{await downloadPdf("pm","preventive-maintenance.pdf");}catch(e:any){notify(e?.message||"Could not generate PDF","error");}}}>Export PDF</Button>
            <Button variant="primary" icon="plus" onClick={() => setModalOpen(true)} disabled={!canWrite}>New schedule</Button>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "PM compliance", value: `${compliance.toFixed(0)}%`, hint: `${active.length - overdue.length} of ${active.length} on time`, icon: "shieldCheck" as IconName, cls: compliance > 90 ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" : "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" },
          { label: "Overdue", value: overdue.length, hint: "past service interval", icon: "alert" as IconName, cls: "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" },
          { label: "Due in 14 days", value: dueSoon.length, hint: "planning / uptime", icon: "calendar" as IconName, cls: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" },
          { label: "Planned hours", value: `${estHours.toFixed(1)}h`, hint: "next cycle workload", icon: "clock" as IconName, cls: "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300" }
        ].map((item) => (
          <Card key={item.label} className="flex items-center gap-3.5 p-4">
            <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", item.cls)}><Icon name={item.icon} size={19} /></span>
            <div>
              <div className="text-[20px] font-semibold leading-none tracking-[-0.03em] text-ink tabular">{item.value}</div>
              <div className="mt-1 text-[11px] font-semibold text-ink">{item.label}</div>
              <div className="text-[10px] text-muted">{item.hint}</div>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <div className="px-4 pt-1 sm:px-5">
          <Tabs
            tabs={[
              { id: "calendar", label: "Calendar" },
              { id: "schedule", label: "Schedule", count: active.length },
              { id: "workload", label: "Technician workload" }
            ]}
            value={tab}
            onChange={setTab}
            className="border-b-0"
          />
        </div>

        {tab === "calendar" && (
          <div className="grid grid-cols-1 border-t border-line xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted transition hover:bg-raised" aria-label="Previous month"><Icon name="chevronLeft" size={15} /></button>
                  <div className="min-w-[160px] text-center text-[14px] font-semibold text-ink">{monthLabel(cursor)}</div>
                  <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted transition hover:bg-raised" aria-label="Next month"><Icon name="chevronRight" size={15} /></button>
                  <Button size="sm" className="ml-1" onClick={() => { setCursor(startOfMonth(new Date())); setSelectedDay(today()); }}>Today</Button>
                </div>
                <div className="flex items-center gap-3 text-[10.5px] text-muted">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-500" /> Overdue</span>
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" /> Scheduled</span>
                </div>
              </div>
              <div className="grid grid-cols-7 border-l border-t border-line text-center text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div key={day} className="border-b border-r border-line bg-raised/60 py-2">{day}</div>)}
              </div>
              <div className="grid grid-cols-7 border-l border-line">
                {weeks.map((week) => {
                  const isToday = week.key === today();
                  const isSelected = week.key === selectedDay;
                  return (
                    <button
                      key={week.key}
                      onClick={() => setSelectedDay(week.key)}
                      className={cn(
                        "min-h-[74px] border-b border-r border-line p-1.5 text-left align-top transition hover:bg-raised/60 sm:min-h-[88px]",
                        !week.inMonth && "bg-raised/30 text-muted/50",
                        isSelected && "bg-brand-50/60 ring-1 ring-inset ring-brand/30 dark:bg-brand-500/[0.08]"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[10.5px] font-semibold", isToday ? "bg-brand text-white" : week.inMonth ? "text-ink" : "text-muted/50")}>{week.date.getDate()}</span>
                        {week.pms.length > 0 && <span className="text-[9px] font-bold text-muted">{week.pms.length}</span>}
                      </div>
                      <div className="mt-1 space-y-0.5">
                        {week.pms.slice(0, 2).map((pm) => (
                          <div key={pm.id} className={cn("truncate rounded px-1 py-0.5 text-[8.5px] font-semibold leading-tight", isOverduePm(pm) ? "bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300" : "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-100")}>
                            {devices.get(pm.deviceId)?.tag ?? pm.title}
                          </div>
                        ))}
                        {week.pms.length > 2 && <div className="px-1 text-[8.5px] font-semibold text-muted">+{week.pms.length - 2} more</div>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-line bg-raised/30 p-5 xl:border-l xl:border-t-0">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">Selected day</div>
              <div className="mt-1 text-[16px] font-semibold text-ink">{fmtDate(selectedDay, { weekday: "long", month: "long", day: "numeric" })}</div>
              <div className="mt-4 space-y-2">
                {selected.map((pm) => {
                  const device = devices.get(pm.deviceId);
                  return (
                    <div key={pm.id} className="rounded-xl border border-line bg-surface p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-[11.5px] font-semibold text-ink">{pm.title}</div>
                          <Link href={`/assets/${pm.deviceId}`} className="mt-0.5 block truncate text-[10px] text-muted hover:text-brand">{device?.tag} · {device?.name}</Link>
                        </div>
                        {isOverduePm(pm) ? <Badge tone="danger">Overdue</Badge> : <Badge tone="info">PM</Badge>}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[9.5px] text-muted">
                        <span>{pm.estimatedHours}h · {members.get(pm.assigneeId)?.name.split(" ")[0]}</span>
                        <div className="flex gap-1">
                          {canWrite && <button onClick={() => generatePMWorkOrder(pm.id)} className="rounded border border-line px-1.5 py-0.5 font-semibold hover:bg-raised">Dispatch</button>}
                          {canWrite && <button onClick={() => completePM(pm.id)} className="rounded border border-line px-1.5 py-0.5 font-semibold hover:bg-raised">Complete</button>}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {selected.length === 0 && (
                  <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center">
                    <Icon name="calendar" size={20} className="mx-auto text-muted" />
                    <div className="mt-2 text-[11.5px] font-medium text-ink">No PM scheduled</div>
                    <div className="mt-0.5 text-[10px] text-muted">Pick another day or add a schedule.</div>
                  </div>
                )}
              </div>

              <div className="mt-5 border-t border-line pt-4">
                <div className="mb-2 flex items-center justify-between text-[10.5px]">
                  <span className="font-semibold text-ink">Monthly compliance</span>
                  <span className="font-semibold text-muted">{compliance.toFixed(0)}%</span>
                </div>
                <Progress value={compliance} tone={compliance > 90 ? "good" : "warn"} />
                <div className="mt-3 text-[10px] leading-relaxed text-muted">Overdue PMs are escalated to the maintenance manager and appear in the daily compliance digest.</div>
              </div>
            </div>
          </div>
        )}

        {tab === "schedule" && (
          <div>
            <div className="flex flex-wrap items-center gap-2 border-b border-line bg-raised/40 px-4 py-2.5 sm:px-5">
              <SearchInput value={query} onChange={setQuery} placeholder="Search schedule, device, tag…" className="w-full sm:w-[260px]" />
              <Select value={frequency} onChange={(event) => setFrequency(event.target.value)} className="w-full sm:w-[140px]">
                <option value="all">All frequencies</option>
                {FREQUENCIES.map((item) => <option key={item}>{item}</option>)}
              </Select>
              <Select value={assignee} onChange={(event) => setAssignee(event.target.value)} className="w-full sm:w-[160px]">
                <option value="all">All technicians</option>
                {state.team.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
              </Select>
              <span className="ml-auto text-[11px] text-muted">{filtered.length} schedules</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead>
                  <tr className="border-b border-line text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-5 py-2.5">Schedule</th>
                    <th className="px-3 py-2.5">Device</th>
                    <th className="px-3 py-2.5">Frequency</th>
                    <th className="px-3 py-2.5">Next due</th>
                    <th className="px-3 py-2.5">Technician</th>
                    <th className="px-3 py-2.5">Est. hours</th>
                    <th className="px-5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((pm) => {
                    const device = devices.get(pm.deviceId);
                    const overdueRow = isOverduePm(pm);
                    return (
                      <tr key={pm.id} className="group border-b border-line/70 last:border-0 hover:bg-raised/50">
                        <td className="px-5 py-3">
                          <div className="text-[12.5px] font-semibold text-ink">{pm.title}</div>
                          <div className="text-[10px] tabular text-muted">{pm.id} · {pm.checklist.length} checklist items</div>
                        </td>
                        <td className="px-3 py-3">
                          <Link href={`/assets/${pm.deviceId}`} className="block text-[11.5px] font-medium text-ink hover:text-brand">{device?.name}</Link>
                          <div className="text-[10px] text-muted">{device?.tag} · {sites.get(device?.siteId ?? "")?.short}</div>
                        </td>
                        <td className="px-3 py-3 text-[11.5px] text-muted">{pm.frequency}</td>
                        <td className="px-3 py-3">
                          <div className={cn("text-[11.5px] font-medium", overdueRow ? "text-rose-600 dark:text-rose-400" : "text-ink")}>{fmtDate(pm.nextDue)}</div>
                          <div className={cn("text-[10px]", overdueRow ? "font-medium text-rose-500" : "text-muted")}>{dueLabel(pm.nextDue)}</div>
                        </td>
                        <td className="px-3 py-3 text-[11.5px] text-muted">{members.get(pm.assigneeId)?.name}</td>
                        <td className="px-3 py-3 text-[11.5px] tabular text-muted">{pm.estimatedHours} h</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button size="sm" variant="ghost" icon="plus" onClick={() => generatePMWorkOrder(pm.id)} disabled={!canWrite}>Dispatch</Button>
                            <Button size="sm" variant="secondary" icon="check" onClick={() => completePM(pm.id)} disabled={!canWrite}>Complete</Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && <EmptyState icon="calendar" title="No schedules match" description="Clear the filters or create a new preventive maintenance schedule." action={<Button variant="primary" icon="plus" onClick={() => setModalOpen(true)}>New schedule</Button>} />}
            </div>
          </div>
        )}

        {tab === "workload" && (
          <div className="grid grid-cols-1 gap-4 border-t border-line p-4 sm:p-5 lg:grid-cols-2 xl:grid-cols-3">
            {workload.map(({ member, pms, hours }) => (
              <div key={member.id} className="rounded-xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand dark:bg-brand-500/10 dark:text-brand-100">{member.initials}</span>
                    <div>
                      <div className="text-[12px] font-semibold text-ink">{member.name}</div>
                      <div className="text-[10px] text-muted">{member.role}</div>
                    </div>
                  </div>
                  <Badge tone={hours > 8 ? "warn" : "good"}>{hours.toFixed(1)}h</Badge>
                </div>
                <div className="mt-3 space-y-1.5">
                  {pms.slice(0, 3).map((pm) => (
                    <div key={pm.id} className="flex items-center justify-between gap-2 rounded-lg bg-raised/60 px-2.5 py-1.5">
                      <span className="truncate text-[10.5px] font-medium text-ink">{devices.get(pm.deviceId)?.tag} · {pm.title}</span>
                      <span className={cn("shrink-0 text-[9.5px]", isOverduePm(pm) ? "font-semibold text-rose-600" : "text-muted")}>{fmtDate(pm.nextDue, { month: "short", day: "numeric" })}</span>
                    </div>
                  ))}
                  {pms.length === 0 && <div className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[10px] text-muted">No PM assigned</div>}
                </div>
                {pms.length > 3 && <div className="mt-2 text-[10px] font-medium text-muted">+{pms.length - 3} more schedules</div>}
                <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
                  <Progress value={member.utilization} tone={member.utilization > 90 ? "warn" : "good"} className="flex-1" />
                  <span className="text-[9.5px] font-semibold text-muted">{member.utilization}% utilized</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Overdue & at-risk schedules" subtitle="Escalated to the maintenance manager" action={<Link href="/reports" className="text-[11.5px] font-semibold text-brand hover:underline">Compliance report</Link>} />
          <div className="divide-y divide-line/70">
            {[...overdue, ...dueSoon].slice(0, 5).map((pm) => {
              const device = devices.get(pm.deviceId);
              return (
                <div key={pm.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", isOverduePm(pm) ? "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" : "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300")}><Icon name="calendar" size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-semibold text-ink">{pm.title}</div>
                    <div className="text-[10.5px] text-muted">{device?.name} · {device?.tag} · {members.get(pm.assigneeId)?.name}</div>
                  </div>
                  <Badge tone={isOverduePm(pm) ? "danger" : "warn"}>{dueLabel(pm.nextDue)}</Badge>
                  <Button size="sm" variant="secondary" onClick={() => generatePMWorkOrder(pm.id)} disabled={!canWrite}>Dispatch</Button>
                </div>
              );
            })}
            {overdue.length + dueSoon.length === 0 && <div className="px-5 py-10 text-center text-[12px] text-muted">Every schedule is on time. Nothing at risk.</div>}
          </div>
        </Card>

        <Card>
          <CardHeader title="Compliance by site" subtitle="Active PM schedules across locations" />
          <div className="space-y-4 px-5 py-4">
            {state.sites.map((site) => {
              const sitePms = active.filter((pm) => devices.get(pm.deviceId)?.siteId === site.id);
              const siteOverdue = sitePms.filter(isOverduePm).length;
              const score = sitePms.length ? ((sitePms.length - siteOverdue) / sitePms.length) * 100 : 100;
              return (
                <div key={site.id}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium text-ink">{site.short}</span>
                    <span className="font-semibold tabular text-muted">{score.toFixed(0)}%</span>
                  </div>
                  <Progress value={score} tone={score > 90 ? "good" : score > 75 ? "warn" : "danger"} />
                  <div className="mt-1 text-[9.5px] text-muted">{sitePms.length} schedules · {siteOverdue} overdue</div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <NewPMModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
