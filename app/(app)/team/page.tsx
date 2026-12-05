"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deviceMap, isOpen } from "@/lib/selectors";
import type { TeamMember } from "@/lib/types";
import { cn, daysUntil, dueLabel, fmtDate, downloadPdf, downloadCsv } from "@/lib/utils";
import { Avatar, Badge, Button, Card, CardHeader, Drawer, EmptyState, Field, Input, Modal, PageHeader, Progress, SearchInput, Select, Tabs } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { HBar } from "@/components/charts";

function AddMemberModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addTeamMember, notify, canWrite } = useStore();
  const [name, setName] = useState("");
  const [role, setRole] = useState("Maintenance Technician");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [specialties, setSpecialties] = useState("");
  const [status, setStatus] = useState<TeamMember["status"]>("Available");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!name.trim()) return notify("Enter a team member name", "warning");
    const initials = name.trim().split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    addTeamMember({
      name: name.trim(),
      initials,
      role: role.trim() || "Maintenance Technician",
      email: email.trim(),
      phone: phone.trim(),
      specialties: specialties.split(",").map((item) => item.trim()).filter(Boolean),
      certifications: [],
      activeJobs: 0,
      utilization: 0,
      status
    });
    onClose();
    setName(""); setRole("Maintenance Technician"); setEmail(""); setPhone(""); setSpecialties("");
  };

  return (
    <Modal open={open} onClose={onClose} title="Add team member" subtitle="Technicians, quality officers, and OEM field engineers." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="userPlus" onClick={submit}>Add member</Button></>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Full name" required className="sm:col-span-2"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Alex Morgan" /></Field>
        <Field label="Role / title"><Input value={role} onChange={(event) => setRole(event.target.value)} /></Field>
        <Field label="Availability">
          <Select value={status} onChange={(event) => setStatus(event.target.value as TeamMember["status"])}>{["Available", "On Job", "Off Duty"].map((item) => <option key={item}>{item}</option>)}</Select>
        </Field>
        <Field label="Email"><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@optra.example" /></Field>
        <Field label="Phone"><Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+1 (555) 010-0000" /></Field>
        <Field label="Specialties (comma separated)" className="sm:col-span-2"><Input value={specialties} onChange={(event) => setSpecialties(event.target.value)} placeholder="Compressors, Pumps, Electrical safety" /></Field>
      </form>
    </Modal>
  );
}

export default function TeamPage() {
  const { state, notify, canWrite, updateTeamMember } = useStore();
  const [tab, setTab] = useState("roster");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [selected, setSelected] = useState<TeamMember | null>(null);

  const devices = useMemo(() => deviceMap(state), [state]);

  const onJob = state.team.filter((member) => member.status === "On Job");
  const available = state.team.filter((member) => member.status === "Available");
  const avgUtilization = state.team.length ? state.team.reduce((sum, member) => sum + member.utilization, 0) / state.team.length : 0;
  const certsExpiring = state.team.flatMap((member) => member.certifications.filter((cert) => { const days = daysUntil(cert.expiry); return days >= 0 && days <= 90; }));

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return state.team.filter((member) => {
      const matchText = !text || `${member.name} ${member.role} ${member.email} ${member.specialties.join(" ")}`.toLowerCase().includes(text);
      const matchStatus = status === "all" || member.status === status;
      return matchText && matchStatus;
    });
  }, [state.team, query, status]);

  const workload = useMemo(() => state.team.map((member) => {
    const orders = state.workOrders.filter((wo) => wo.assigneeId === member.id && isOpen(wo));
    const hours = orders.reduce((sum, wo) => sum + Math.max(1, wo.slaHours / 8), 0);
    return { member, orders, hours, capacity: 40 };
  }).sort((a, b) => b.hours - a.hours), [state.team, state.workOrders]);

  const specialties = useMemo(() => {
    const set = new Set<string>();
    state.team.forEach((member) => member.specialties.forEach((item) => set.add(item)));
    return [...set].sort();
  }, [state.team]);

  const allCerts = useMemo(() => state.team.flatMap((member) => member.certifications.map((cert) => ({ member, cert }))).sort((a, b) => daysUntil(a.cert.expiry) - daysUntil(b.cert.expiry)), [state.team]);

  const setAvailability = (member: TeamMember, next: TeamMember["status"]) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    updateTeamMember(member.id, { status: next });
    notify(`${member.name} marked ${next.toLowerCase()}`, "info");
  };

  const renewCert = (member: TeamMember, certName: string) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    const next = new Date();
    next.setFullYear(next.getFullYear() + 1);
    updateTeamMember(member.id, {
      certifications: member.certifications.map((cert) => cert.name === certName ? { ...cert, expiry: next.toISOString().slice(0, 10) } : cert)
    });
    notify(`${certName} renewed for 12 months`, "success");
  };

  return (
    <div>
      <PageHeader
        title="Team & Skills"
        description="Bench strength, technician utilization, certifications, and specialties at a glance."
        actions={
          <div className="flex items-center gap-2">
            <Button icon="download" onClick={async()=>{try{await downloadPdf("team","team-report.pdf");}catch(e:any){notify(e?.message||"Could not generate PDF","error");}}}>Export PDF</Button>
            <Button icon="download" onClick={() => { downloadCsv("optra-team-roster.csv", ["Name","Role","Status","Email","Phone","Active jobs","Utilization","Specialties"], filtered.map((m) => [m.name, m.role, m.status, m.email, m.phone, m.activeJobs, m.utilization, m.specialties.join("; ")])); notify("Team roster exported", "info"); }}>Export CSV</Button>
            <Button variant="primary" icon="plus" onClick={() => setModalOpen(true)} disabled={!canWrite}>Add member</Button>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Team members", value: state.team.length, hint: `${onJob.length} on job · ${available.length} available`, icon: "users" as IconName, cls: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" },
          { label: "Avg. utilization", value: `${avgUtilization.toFixed(0)}%`, hint: "billable and planned work", icon: "activity" as IconName, cls: "bg-teal-50 text-teal-600 dark:bg-teal-400/10 dark:text-teal-300" },
          { label: "Open assignments", value: state.workOrders.filter(isOpen).length, hint: "across all technicians", icon: "wrench" as IconName, cls: "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300" },
          { label: "Certs expiring ≤ 90d", value: certsExpiring.length, hint: "schedule recertification", icon: "award" as IconName, cls: certsExpiring.length > 0 ? "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" }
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
              { id: "roster", label: "Roster", count: state.team.length },
              { id: "workload", label: "Workload" },
              { id: "skills", label: "Skills matrix" },
              { id: "certs", label: "Certifications", count: certsExpiring.length }
            ]}
            value={tab}
            onChange={setTab}
            className="border-b-0"
          />
        </div>

        {tab === "roster" && (
          <div>
            <div className="flex flex-wrap items-center gap-2 border-t border-line bg-raised/40 px-4 py-2.5 sm:px-5">
              <SearchInput value={query} onChange={setQuery} placeholder="Search name, role, specialty…" className="w-full sm:w-[280px]" />
              <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full sm:w-[150px]">
                <option value="all">All availability</option>
                <option>Available</option>
                <option>On Job</option>
                <option>Off Duty</option>
              </Select>
              <span className="ml-auto text-[11px] text-muted">{filtered.length} members</span>
              <Button size="sm" icon="userPlus" onClick={() => setModalOpen(true)} disabled={!canWrite}>Add member</Button>
            </div>
            <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((member) => {
                const openJobs = state.workOrders.filter((wo) => wo.assigneeId === member.id && isOpen(wo));
                return (
                  <div key={member.id} className="rounded-xl border border-line bg-surface p-4 transition hover:border-brand/30 hover:shadow-card">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={member.name} initials={member.initials} size={40} />
                        <div>
                          <div className="text-[13px] font-semibold leading-tight text-ink">{member.name}</div>
                          <div className="mt-0.5 text-[10px] text-muted">{member.role}</div>
                        </div>
                      </div>
                      <Badge tone={member.status === "Available" ? "good" : member.status === "On Job" ? "info" : "neutral"} dot>{member.status}</Badge>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1">
                      {member.specialties.slice(0, 3).map((item) => <Badge key={item} tone="neutral">{item}</Badge>)}
                    </div>

                    <div className="mt-3 space-y-1 text-[10.5px] text-muted">
                      <div className="flex items-center gap-2"><Icon name="mail" size={12} /> <span className="truncate">{member.email}</span></div>
                      <div className="flex items-center gap-2"><Icon name="phone" size={12} /> {member.phone}</div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-center">
                      <div>
                        <div className="text-[14px] font-semibold tabular text-ink">{openJobs.length}</div>
                        <div className="text-[9px] uppercase tracking-wide text-muted">Open jobs</div>
                      </div>
                      <div>
                        <div className={cn("text-[14px] font-semibold tabular", member.utilization > 90 ? "text-rose-600" : member.utilization > 75 ? "text-amber-600" : "text-emerald-600")}>{member.utilization}%</div>
                        <div className="text-[9px] uppercase tracking-wide text-muted">Utilized</div>
                      </div>
                    </div>

                    <div className="mt-2"><Progress value={member.utilization} tone={member.utilization > 90 ? "danger" : member.utilization > 75 ? "warn" : "good"} /></div>

                    <div className="mt-3 flex items-center gap-2">
                      <Button size="sm" variant="secondary" className="flex-1" icon="eye" onClick={() => setSelected(member)}>Profile</Button>
                      <Button size="sm" variant="ghost" icon={member.status === "Off Duty" ? "check" : "pause"} onClick={() => setAvailability(member, member.status === "Off Duty" ? "Available" : "Off Duty")} disabled={!canWrite}>
                        {member.status === "Off Duty" ? "Activate" : "Set off duty"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
            {filtered.length === 0 && <EmptyState icon="users" title="No team members match" description="Clear the filters or add a new team member." action={<Button variant="primary" icon="userPlus" onClick={() => setModalOpen(true)}>Add member</Button>} />}
          </div>
        )}

        {tab === "workload" && (
          <div className="grid grid-cols-1 gap-4 border-t border-line p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_330px]">
            <div className="overflow-hidden rounded-xl border border-line">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line bg-raised/50 text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-4 py-2.5">Technician</th>
                    <th className="px-3 py-2.5">Open jobs</th>
                    <th className="px-3 py-2.5">Planned load</th>
                    <th className="px-4 py-2.5">Capacity</th>
                  </tr>
                </thead>
                <tbody>
                  {workload.map(({ member, orders, hours, capacity }) => (
                    <tr key={member.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={member.name} initials={member.initials} size={28} />
                          <div>
                            <div className="text-[11.5px] font-semibold text-ink">{member.name}</div>
                            <div className="text-[9.5px] text-muted">{member.role}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[11px] tabular text-ink">{orders.length}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-24"><Progress value={(hours / capacity) * 100} tone={hours > capacity ? "danger" : hours > capacity * 0.85 ? "warn" : "good"} /></div>
                          <span className="text-[10px] tabular text-muted">{hours.toFixed(0)}h</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[10px] text-muted">{capacity}h / week</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-4">
              <Card className="shadow-none">
                <CardHeader title="Coverage by modality" subtitle="Assigned technician depth" />
                <div className="space-y-3 px-4 py-4">
                  {specialties.slice(0, 8).map((specialty) => {
                    const count = state.team.filter((member) => member.specialties.includes(specialty)).length;
                    return <HBar key={specialty} label={specialty} value={count} max={Math.max(1, state.team.length)} color="#0E7C86" suffix={` tech${count === 1 ? "" : "s"}`} />;
                  })}
                </div>
              </Card>
              <Card className="shadow-none p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-muted"><Icon name="alert" size={13} className="text-amber-500" /> Capacity watch</div>
                <div className="mt-2 space-y-2">
                  {workload.filter((row) => row.member.utilization > 85).slice(0, 3).map(({ member }) => (
                    <div key={member.id} className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-[10.5px] dark:border-amber-400/20 dark:bg-amber-400/[0.07]">
                      <span className="font-semibold text-ink">{member.name}</span> is at {member.utilization}% utilization. Consider redistributing non-critical PMs.
                    </div>
                  ))}
                  {workload.filter((row) => row.member.utilization > 85).length === 0 && <div className="text-[10.5px] text-muted">All technicians are within sustainable capacity.</div>}
                </div>
              </Card>
            </div>
          </div>
        )}

        {tab === "skills" && (
          <div className="border-t border-line">
            <div className="overflow-x-auto p-4 sm:p-5">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead>
                  <tr>
                    <th className="sticky left-0 bg-surface px-3 py-2 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">Technician</th>
                    {specialties.map((specialty) => (
                      <th key={specialty} className="px-2 py-2 text-center align-bottom">
                        <div className="mx-auto h-24 w-[96px] origin-bottom-left -rotate-45 text-[9.5px] font-semibold text-muted">{specialty}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {state.team.map((member) => (
                    <tr key={member.id} className="border-t border-line/70">
                      <td className="sticky left-0 bg-surface px-3 py-2.5">
                        <div className="text-[11px] font-semibold text-ink">{member.name}</div>
                        <div className="text-[9px] text-muted">{member.role}</div>
                      </td>
                      {specialties.map((specialty) => (
                        <td key={specialty} className="px-2 py-2.5 text-center">
                          {member.specialties.includes(specialty) ? (
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"><Icon name="check" size={12} /></span>
                          ) : (
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-raised text-muted/40">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-line bg-raised/40 px-5 py-3 text-[10.5px] text-muted">
              Coverage gaps: {specialties.filter((specialty) => state.team.filter((member) => member.specialties.includes(specialty)).length < 2).join(", ") || "none"}. Aim for at least two trained technicians per critical modality.
            </div>
          </div>
        )}

        {tab === "certs" && (
          <div className="border-t border-line">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead>
                  <tr className="border-b border-line bg-raised/40 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-5 py-2.5">Certification</th>
                    <th className="px-3 py-2.5">Technician</th>
                    <th className="px-3 py-2.5">Expiry</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {allCerts.map(({ member, cert }) => {
                    const days = daysUntil(cert.expiry);
                    return (
                      <tr key={`${member.id}-${cert.name}`} className="border-b border-line/70 last:border-0">
                        <td className="px-5 py-3 text-[11.5px] font-semibold text-ink">{cert.name}</td>
                        <td className="px-3 py-3 text-[10.5px] text-muted">{member.name}</td>
                        <td className="px-3 py-3">
                          <div className="text-[10.5px] text-ink">{fmtDate(cert.expiry)}</div>
                          <div className={cn("text-[9.5px]", days < 0 ? "font-medium text-rose-500" : days <= 60 ? "font-medium text-amber-600" : "text-muted")}>{dueLabel(cert.expiry)}</div>
                        </td>
                        <td className="px-3 py-3"><Badge tone={days < 0 ? "danger" : days <= 90 ? "warn" : "good"} dot>{days < 0 ? "Expired" : days <= 90 ? "Expiring" : "Current"}</Badge></td>
                        <td className="px-5 py-3 text-right"><Button size="sm" variant="secondary" icon="refresh" onClick={() => renewCert(member, cert.name)} disabled={!canWrite}>Renew</Button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-1 gap-4 border-t border-line p-4 sm:grid-cols-3 sm:p-5">
              <div className="rounded-xl border border-line p-4">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">Current</div>
                <div className="mt-1 text-[18px] font-semibold tabular text-emerald-600">{allCerts.filter(({ cert }) => daysUntil(cert.expiry) > 90).length}</div>
              </div>
              <div className="rounded-xl border border-line p-4">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">Expiring ≤ 90d</div>
                <div className="mt-1 text-[18px] font-semibold tabular text-amber-600">{allCerts.filter(({ cert }) => { const days = daysUntil(cert.expiry); return days >= 0 && days <= 90; }).length}</div>
              </div>
              <div className="rounded-xl border border-line p-4">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">Expired</div>
                <div className="mt-1 text-[18px] font-semibold tabular text-rose-600">{allCerts.filter(({ cert }) => daysUntil(cert.expiry) < 0).length}</div>
              </div>
            </div>
          </div>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Today's coverage" subtitle="Technicians available for dispatch" action={<Badge tone={available.length > 0 ? "good" : "warn"}>{available.length} available</Badge>} />
          <div className="divide-y divide-line/70">
            {workload.filter((row) => row.member.status !== "Off Duty").slice(0, 5).map(({ member, orders }) => (
              <div key={member.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <Avatar name={member.name} initials={member.initials} size={30} />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-semibold text-ink">{member.name}</div>
                  <div className="text-[10px] text-muted">{member.specialties.slice(0, 3).join(" · ")}</div>
                </div>
                <Badge tone={member.status === "Available" ? "good" : "info"} dot>{member.status}</Badge>
                <span className="text-[10px] text-muted">{orders.length} open</span>
                <Link href="/work-orders" className="text-[10.5px] font-semibold text-brand hover:underline">Assign</Link>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="On-call rotation" subtitle="After-hours coverage" />
          <div className="space-y-3 px-5 py-4">
            {state.team.slice(0, 4).map((member, index) => (
              <div key={member.id} className="flex items-center gap-3">
                <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg text-[9px] font-bold", index === 0 ? "bg-brand text-white" : "bg-raised text-muted")}>{index === 0 ? "NOW" : `W${index + 1}`}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium text-ink">{member.name}</div>
                  <div className="text-[9.5px] text-muted">{member.phone}</div>
                </div>
                <Icon name="phone" size={13} className="text-muted" />
              </div>
            ))}
          </div>
          <div className="border-t border-line px-5 py-3 text-[10px] text-muted">Rotation resets every Monday at 07:00. Escalate to the maintenance manager after 30 minutes without acknowledgement.</div>
        </Card>
      </div>

      <AddMemberModal open={modalOpen} onClose={() => setModalOpen(false)} />

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.name ?? "Team member"} subtitle={selected?.role}
        footer={selected && (
          <div className="flex items-center justify-between gap-2">
            <Button icon="mail" onClick={() => notify(`Message drafted for ${selected.name}`, "info")}>Contact</Button>
            <div className="flex gap-2">
              <Button onClick={() => setAvailability(selected, selected.status === "Off Duty" ? "Available" : "Off Duty")} disabled={!canWrite}>{selected.status === "Off Duty" ? "Mark available" : "Set off duty"}</Button>
              <Link href="/work-orders"><Button variant="primary" icon="wrench">Assign job</Button></Link>
            </div>
          </div>
        )}>
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={selected.name} initials={selected.initials} size={56} />
              <div>
                <div className="text-[15px] font-semibold text-ink">{selected.name}</div>
                <div className="text-[11px] text-muted">{selected.role}</div>
                <div className="mt-1 flex items-center gap-2">
                  <Badge tone={selected.status === "Available" ? "good" : selected.status === "On Job" ? "info" : "neutral"} dot>{selected.status}</Badge>
                  <span className="text-[10px] text-muted">{selected.utilization}% utilized</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-line bg-raised/40 p-3">
                <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Open jobs</div>
                <div className="mt-1 text-[16px] font-semibold tabular text-ink">{state.workOrders.filter((wo) => wo.assigneeId === selected.id && isOpen(wo)).length}</div>
              </div>
              <div className="rounded-xl border border-line bg-raised/40 p-3">
                <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Completed</div>
                <div className="mt-1 text-[16px] font-semibold tabular text-ink">{state.workOrders.filter((wo) => wo.assigneeId === selected.id && wo.status === "Completed").length}</div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Contact</div>
              <div className="space-y-1.5 rounded-xl border border-line p-3 text-[11px]">
                <div className="flex items-center gap-2 text-muted"><Icon name="mail" size={13} /> {selected.email || "—"}</div>
                <div className="flex items-center gap-2 text-muted"><Icon name="phone" size={13} /> {selected.phone || "—"}</div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Specialties</div>
              <div className="flex flex-wrap gap-1.5">{selected.specialties.map((item) => <Badge key={item} tone="info">{item}</Badge>)}</div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Certifications</div>
              <div className="space-y-1.5">
                {selected.certifications.map((cert) => {
                  const days = daysUntil(cert.expiry);
                  return (
                    <div key={cert.name} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
                      <Icon name="award" size={13} className="text-amber-500" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] font-medium text-ink">{cert.name}</div>
                        <div className="text-[9px] text-muted">{fmtDate(cert.expiry)}</div>
                      </div>
                      <Badge tone={days < 0 ? "danger" : days <= 90 ? "warn" : "good"}>{days < 0 ? "Expired" : `${days}d`}</Badge>
                    </div>
                  );
                })}
                {selected.certifications.length === 0 && <div className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[10px] text-muted">No certifications on file.</div>}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Current assignments</div>
              <div className="space-y-1.5">
                {state.workOrders.filter((wo) => wo.assigneeId === selected.id && isOpen(wo)).slice(0, 4).map((wo) => (
                  <Link key={wo.id} href={`/work-orders/${wo.id}`} className="flex items-center gap-2.5 rounded-lg border border-line px-3 py-2 transition hover:bg-raised">
                    <Icon name="wrench" size={13} className="text-muted" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10.5px] font-medium text-ink">{wo.title}</div>
                      <div className="text-[9px] text-muted">{wo.id} · {devices.get(wo.deviceId)?.tag}</div>
                    </div>
                    <Badge tone={wo.priority === "Critical" ? "danger" : wo.priority === "High" ? "warn" : "info"}>{wo.priority}</Badge>
                  </Link>
                ))}
                {state.workOrders.filter((wo) => wo.assigneeId === selected.id && isOpen(wo)).length === 0 && <div className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[10px] text-muted">No open assignments.</div>}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
