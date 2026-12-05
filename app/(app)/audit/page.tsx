"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import type { AuditEvent } from "@/lib/types";
import { cn, downloadCsv, fmtDate, relativeTime , downloadPdf } from "@/lib/utils";
import { Avatar, Badge, Button, Card, CardHeader, Drawer, EmptyState, PageHeader, SearchInput, Select, Tabs } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { BarChart, Donut } from "@/components/charts";
import type { Tone } from "@/components/ui";

const TYPES: AuditEvent["type"][] = ["create", "update", "complete", "delete", "login", "export", "approve"];

const typeTone: Record<AuditEvent["type"], Tone> = {
  create: "info",
  update: "warn",
  complete: "good",
  delete: "danger",
  login: "purple",
  export: "neutral",
  approve: "good"
};

const typeIcon: Record<AuditEvent["type"], IconName> = {
  create: "plus",
  update: "edit",
  complete: "checkCircle",
  delete: "trash",
  login: "logout",
  export: "download",
  approve: "shieldCheck"
};

function initialsFor(name: string) {
  if (name === "System") return "SY";
  return name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function dayKey(value: string) {
  return new Date(value).toDateString();
}

function dayLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" });
}

export default function AuditPage() {
  const { state, notify, canAdmin, resetDemo } = useStore();
  const [tab, setTab] = useState("timeline");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [actor, setActor] = useState("all");
  const [range, setRange] = useState("all");
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const [verification, setVerification] = useState<{ valid: boolean; checked: number; brokenAt: string | null } | null>(null);

  const actors = useMemo(() => [...new Set(state.audit.map((event) => event.actor))].sort(), [state.audit]);

  const rangedAudit = useMemo(() => {
    const now = Date.now();
    const limits: Record<string, number> = { "24h": 24 * 3_600_000, "7d": 7 * 86_400_000, "30d": 30 * 86_400_000 };
    if (range === "all") return state.audit;
    const limit = limits[range] ?? Infinity;
    return state.audit.filter((event) => now - new Date(event.at).getTime() <= limit);
  }, [state.audit, range]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return rangedAudit.filter((event) => {
      const matchText = !text || `${event.id} ${event.actor} ${event.action} ${event.target} ${event.detail}`.toLowerCase().includes(text);
      const matchType = type === "all" || event.type === type;
      const matchActor = actor === "all" || event.actor === actor;
      return matchText && matchType && matchActor;
    }).sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [rangedAudit, query, type, actor]);

  const grouped = useMemo(() => {
    const map = new Map<string, AuditEvent[]>();
    filtered.forEach((event) => {
      const key = dayKey(event.at);
      map.set(key, [...(map.get(key) ?? []), event]);
    });
    return [...map.entries()];
  }, [filtered]);

  const todayCount = state.audit.filter((event) => dayKey(event.at) === new Date().toDateString()).length;
  const systemCount = state.audit.filter((event) => event.actor === "System").length;
  const changes = state.audit.filter((event) => event.type === "update" || event.type === "create" || event.type === "delete").length;

  const typeSeries = useMemo(() => TYPES.map((item) => ({
    label: item[0].toUpperCase() + item.slice(1),
    value: state.audit.filter((event) => event.type === item).length,
    color: item === "delete" ? "#D93A4A" : item === "complete" || item === "approve" ? "#12805C" : item === "update" ? "#C77D0A" : item === "create" ? "#2D6BFF" : item === "login" ? "#7C5CFF" : "#94A3B8"
  })).filter((item) => item.value > 0), [state.audit]);

  const actorRows = useMemo(() => actors.map((name) => ({
    name,
    total: state.audit.filter((event) => event.actor === name).length,
    last: state.audit.filter((event) => event.actor === name).sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())[0]?.at
  })).sort((a, b) => b.total - a.total), [actors, state.audit]);

  const actorRole = (name: string) => {
    if (name === "System") return "Automation";
    return state.users.find((entry) => entry.name === name)?.role
      ?? state.team.find((entry) => entry.name === name)?.role
      ?? "User";
  };

  const actorTone = (name: string): Tone => {
    const role = actorRole(name);
    if (role === "Admin") return "purple";
    if (role === "Manager") return "info";
    return "neutral";
  };

  const exportCsv = () => {
    downloadCsv("optra-audit-trail.csv",
      ["Event", "Timestamp", "Actor", "Action", "Target", "Detail", "Type"],
      filtered.map((event) => [event.id, event.at, event.actor, event.action, event.target, event.detail, event.type])
    );
    notify("Audit trail exported", "info");
  };

  const verify = async () => {
    try {
      const response = await fetch("/api/audit/verify", { credentials: "same-origin", cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as { valid?: boolean; checked?: number; brokenAt?: string | null; message?: string } | null;
      if (!response.ok || !payload || typeof payload.valid !== "boolean") {
        notify(payload?.message ?? "Audit verification failed", "error");
        return;
      }
      const result = { valid: payload.valid, checked: payload.checked ?? 0, brokenAt: payload.brokenAt ?? null };
      setVerification(result);
      if (result.valid) {
        notify(`Audit chain verified — ${result.checked} records intact`, "success");
      } else {
        notify(`Audit chain broken at ${result.brokenAt ?? "an unknown record"}`, "error");
      }
    } catch {
      notify("Could not reach the audit verification service", "error");
    }
  };

  const eventLink = (event: AuditEvent) => {
    if (event.target.startsWith("WO-")) return `/work-orders/${event.target}`;
    if (event.target.startsWith("AST-")) return `/assets/${event.target}`;
    return null;
  };

  return (
    <div>
      <PageHeader
        eyebrow="Governance"
        title="Audit Trail"
        description="An append-only record of every change across assets, work orders, contracts, and access — timestamped, attributed, and surveyor-ready."
        actions={<><Button variant="secondary" onClick={async ()=>{ try{ await downloadPdf("audit","audit-log.pdf"); notify("PDF downloaded","success"); }catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}><Icon name="download" size={14}/> PDF</Button><Button icon="download" onClick={exportCsv}>Export CSV</Button><Button variant="primary" icon="shieldCheck" onClick={verify}>{verification?.valid ? `Verified · ${verification.checked}` : "Verify integrity"}</Button></>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Events today", value: todayCount, hint: `${state.audit.length} retained records`, icon: "history" as IconName, cls: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" },
          { label: "Tracked changes", value: changes, hint: "create, update, delete", icon: "edit" as IconName, cls: "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300" },
          { label: "Named actors", value: actors.filter((name) => name !== "System").length, hint: `${systemCount} system events`, icon: "users" as IconName, cls: "bg-teal-50 text-teal-600 dark:bg-teal-400/10 dark:text-teal-300" },
          { label: "Retention", value: "7 yr", hint: "ISO 13485 §4.2.5", icon: "shield" as IconName, cls: "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" }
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
              { id: "timeline", label: "Timeline" },
              { id: "table", label: "Register", count: filtered.length },
              { id: "actors", label: "Actors" },
              { id: "integrity", label: "Integrity" }
            ]}
            value={tab}
            onChange={setTab}
            className="border-b-0"
          />
        </div>

        {tab !== "integrity" && tab !== "actors" && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line bg-raised/40 px-4 py-2.5 sm:px-5">
            <SearchInput value={query} onChange={setQuery} placeholder="Search actor, action, target…" className="w-full sm:w-[260px]" />
            <Select value={type} onChange={(event) => setType(event.target.value)} className="w-full sm:w-[135px]">
              <option value="all">All types</option>
              {TYPES.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
            </Select>
            <Select value={actor} onChange={(event) => setActor(event.target.value)} className="w-full sm:w-[150px]">
              <option value="all">All actors</option>
              {actors.map((name) => <option key={name}>{name}</option>)}
            </Select>
            <Select value={range} onChange={(event) => setRange(event.target.value)} className="w-full sm:w-[135px]">
              <option value="all">All time</option>
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </Select>
            <span className="ml-auto text-[11px] text-muted">{filtered.length} events</span>
          </div>
        )}

        {tab === "timeline" && (
          <div className="border-t border-line">
            {grouped.map(([key, events]) => (
              <div key={key}>
                <div className="sticky top-[68px] z-10 flex items-center gap-2 border-b border-line bg-surface/95 px-5 py-2 backdrop-blur">
                  <Icon name="calendar" size={12} className="text-muted" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">{dayLabel(events[0].at)}</span>
                  <span className="rounded-full bg-raised px-1.5 py-0.5 text-[9px] font-semibold tabular text-muted">{events.length}</span>
                </div>
                <div className="divide-y divide-line/60">
                  {events.map((event) => {
                    const link = eventLink(event);
                    return (
                      <button key={event.id} onClick={() => setSelected(event)} className="flex w-full items-start gap-3 px-5 py-3 text-left transition hover:bg-raised/50">
                        <span className="relative mt-0.5 flex flex-col items-center">
                          <span className={cn("flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-surface",
                            event.type === "delete" ? "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" :
                            event.type === "complete" || event.type === "approve" ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" :
                            event.type === "update" ? "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" :
                            event.type === "create" ? "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" :
                            event.type === "login" ? "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300" :
                            "bg-raised text-muted")}>
                            <Icon name={typeIcon[event.type]} size={13} />
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[12px] font-semibold text-ink">{event.action}</span>
                            <Badge tone={typeTone[event.type]}>{event.type}</Badge>
                            {link ? (
                              <Link href={link} onClick={(click) => click.stopPropagation()} className="text-[10.5px] font-semibold text-brand hover:underline">{event.target}</Link>
                            ) : (
                              <span className="text-[10.5px] font-medium tabular text-muted">{event.target}</span>
                            )}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{event.detail}</span>
                          <span className="mt-1 flex items-center gap-1.5 text-[9.5px] text-muted">
                            <span className="font-medium text-ink/70">{event.actor}</span>
                            <span>·</span>
                            <span>{relativeTime(event.at)}</span>
                            <span>·</span>
                            <span className="font-mono">{event.id}</span>
                          </span>
                        </span>
                        <Icon name="chevronRight" size={13} className="mt-1.5 shrink-0 text-muted/60" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {filtered.length === 0 && <EmptyState icon="history" title="No audit events match" description="Adjust the filters to widen the search window." />}
          </div>
        )}

        {tab === "table" && (
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full min-w-[880px] text-left">
              <thead>
                <tr className="border-b border-line text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                  <th className="px-5 py-2.5">Event</th>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">Actor</th>
                  <th className="px-3 py-2.5">Action</th>
                  <th className="px-3 py-2.5">Target</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-5 py-2.5 text-right">Detail</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((event) => (
                  <tr key={event.id} className="border-b border-line/70 last:border-0 hover:bg-raised/50">
                    <td className="px-5 py-2.5 font-mono text-[10px] text-muted">{event.id}</td>
                    <td className="px-3 py-2.5">
                      <div className="text-[10.5px] text-ink">{fmtDate(event.at)}</div>
                      <div className="text-[9.5px] text-muted">{new Date(event.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[10.5px] text-muted">{event.actor}</td>
                    <td className="px-3 py-2.5 text-[10.5px] font-medium text-ink">{event.action}</td>
                    <td className="px-3 py-2.5"><span className="font-mono text-[10px] text-muted">{event.target}</span></td>
                    <td className="px-3 py-2.5"><Badge tone={typeTone[event.type]} dot>{event.type}</Badge></td>
                    <td className="px-5 py-2.5 text-right"><Button size="sm" variant="ghost" onClick={() => setSelected(event)}>Inspect</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <EmptyState icon="history" title="No audit events match" description="Adjust the filters to widen the search window." />}
          </div>
        )}

        {tab === "actors" && (
          <div className="grid grid-cols-1 gap-5 border-t border-line p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="overflow-hidden rounded-xl border border-line">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line bg-raised/50 text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-4 py-2.5">Actor</th>
                    <th className="px-3 py-2.5">Events</th>
                    <th className="px-3 py-2.5">Last activity</th>
                    <th className="px-4 py-2.5">Role signal</th>
                  </tr>
                </thead>
                <tbody>
                  {actorRows.map((row) => (
                    <tr key={row.name} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={row.name} initials={initialsFor(row.name)} size={28} />
                          <div>
                            <div className="text-[11.5px] font-semibold text-ink">{row.name}</div>
                            <div className="text-[9.5px] text-muted">{state.team.find((member) => member.name === row.name)?.role ?? (row.name === "System" ? "Automated monitor" : "Workspace user")}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[11px] font-semibold tabular text-ink">{row.total}</td>
                      <td className="px-3 py-3 text-[10.5px] text-muted">{row.last ? relativeTime(row.last) : "—"}</td>
                      <td className="px-4 py-3">
                        <Badge tone={actorTone(row.name)}>
                          {actorRole(row.name)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Card className="shadow-none">
              <CardHeader title="Event mix" subtitle="All retained records" />
              <div className="px-4 py-4"><Donut segments={typeSeries} size={148} thickness={14} centerLabel="Events" centerValue={String(state.audit.length)} /></div>
            </Card>
          </div>
        )}

        {tab === "integrity" && (
          <div className="grid grid-cols-1 gap-5 border-t border-line p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              <Card className="shadow-none">
                <CardHeader title="Chain of custody" subtitle="Append-only ledger with SHA-linked records" action={<Badge tone={verification?.valid ? "good" : "info"} dot>{verification?.valid ? "Verified" : "Ready to verify"}</Badge>} />
                <div className="space-y-3 px-5 py-4">
                  {[
                    { label: "Append-only writes", detail: "Events cannot be edited or removed after commit.", ok: true },
                    { label: "Actor attribution", detail: "Every write carries a named user or the System monitor.", ok: true },
                    { label: "Timestamp authority", detail: "Records use server-synchronized UTC timestamps.", ok: true },
                    { label: "Verifiable export", detail: "Exports can be re-checked against the server-side chain.", ok: verification?.valid },
                    { label: "Retention policy", detail: "Seven-year retention aligned to ISO 13485 §4.2.5.", ok: true }
                  ].map((item) => (
                    <div key={item.label} className="flex items-start gap-2.5">
                      <span className={cn("mt-0.5 flex h-4 w-4 items-center justify-center rounded-full", item.ok ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300" : "bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300")}>
                        <Icon name={item.ok ? "check" : "clock"} size={10} />
                      </span>
                      <div>
                        <div className="text-[11px] font-semibold text-ink">{item.label}</div>
                        <div className="text-[10px] leading-relaxed text-muted">{item.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="border-t border-line px-5 py-3">
                  <Button variant="primary" icon="shieldCheck" onClick={verify} className="w-full">{verification?.valid ? "Re-verify chain" : "Verify chain now"}</Button>
                </div>
              </Card>

              <Card className="shadow-none">
                <CardHeader title="Recent event volume" subtitle="Events per actor" />
                <div className="px-5 py-4">
                  <BarChart
                    labels={actorRows.slice(0, 6).map((row) => row.name.split(" ")[0])}
                    series={[{ name: "Events", color: "#0E7C86", values: actorRows.slice(0, 6).map((row) => row.total) }]}
                    height={180}
                  />
                </div>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="shadow-none p-5">
                <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">Chain status</div>
                <div className={cn("mt-2 rounded-lg border p-3 text-[11px] leading-relaxed", verification?.valid ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300" : "border-line bg-raised/50 text-muted")}>
                  {verification
                    ? verification.valid
                      ? `${verification.checked} records verified against the SHA-256 chain.`
                      : `Chain broken at ${verification.brokenAt ?? "an unknown record"}. Contact an administrator.`
                    : "Run verification to check every stored event against the chain."}
                </div>
                <div className="mt-3 flex items-center justify-between text-[10.5px]">
                  <span className="text-muted">Last committed</span>
                  <span className="font-medium text-ink">{state.audit[0] ? relativeTime(state.audit[0].at) : "—"}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10.5px]">
                  <span className="text-muted">Records retained</span>
                  <span className="font-medium text-ink">{state.audit.length}</span>
                </div>
              </Card>

              <Card className="shadow-none p-5">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-muted"><Icon name="info" size={13} /> Surveyor note</div>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  The audit trail is the authoritative record for equipment history review. Export the register before an accreditation visit and retain the manifest with the evidence pack.
                </p>
                <div className="mt-3 grid gap-2"><Button icon="download" onClick={async ()=>{ try{ await downloadPdf("audit","audit-log.pdf"); notify("PDF downloaded","success"); }catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }} className="w-full">Download PDF register</Button><Button variant="secondary" icon="download" onClick={exportCsv} className="w-full">Export CSV</Button></div>
              </Card>

              {canAdmin && (
                <Card className="border-rose-200 p-5 dark:border-rose-400/20">
                  <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-rose-600 dark:text-rose-400">Data operations</div>
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">Replace operational records with the sample dataset. User accounts, preferences, and this audit history are kept.</p>
                  <Button variant="danger" icon="refresh" className="mt-3 w-full" onClick={() => { void resetDemo(); }}>Restore sample data</Button>
                </Card>
              )}
            </div>
          </div>
        )}
      </Card>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.action ?? "Audit event"} subtitle={selected ? `${selected.id} · ${selected.type}` : undefined}
        footer={selected && (
          <div className="flex items-center justify-between gap-2">
            <Button icon="download" onClick={async () => { if (!selected) return; try { await downloadPdf("audit-event", `audit-${selected.id}.pdf`, { id: selected.id }); notify("Audit event downloaded", "success"); } catch (e: any) { notify(e?.message || "Could not generate PDF", "error"); } }}>Export event</Button>
            {eventLink(selected) ? <Link href={eventLink(selected) as string}><Button variant="primary" icon="arrowRight">Open {selected.target}</Button></Link> : <Button variant="primary" disabled>No linked record</Button>}
          </div>
        )}>
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-xl border border-line bg-raised/40 p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-muted ring-1 ring-line"><Icon name={typeIcon[selected.type]} size={16} /></span>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold text-ink">{selected.action}</div>
                <div className="text-[10px] text-muted">{fmtDate(selected.at)} · {new Date(selected.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</div>
              </div>
              <Badge tone={typeTone[selected.type]} dot>{selected.type}</Badge>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Detail</div>
              <p className="rounded-xl border border-line p-3 text-[12px] leading-relaxed text-ink">{selected.detail}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Actor", value: selected.actor },
                { label: "Target", value: selected.target },
                { label: "Event ID", value: selected.id },
                { label: "Recorded", value: relativeTime(selected.at) }
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-line p-3">
                  <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</div>
                  <div className="mt-1 break-all text-[11px] font-medium text-ink">{item.value}</div>
                </div>
              ))}
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Context</div>
              <div className="space-y-2 rounded-xl border border-line p-3 text-[10.5px] leading-relaxed text-muted">
                <div className="flex justify-between gap-3"><span>Organization</span><span className="text-right font-medium text-ink">{state.settings.organization}</span></div>
                <div className="flex justify-between gap-3"><span>Environment</span><span className="text-right font-medium text-ink">Production · demo dataset</span></div>
                <div className="flex justify-between gap-3"><span>Source</span><span className="text-right font-medium text-ink">Optra Maintenance web client</span></div>
                <div className="flex justify-between gap-3"><span>Integrity</span><span className={cn("text-right font-semibold", verification?.valid ? "text-emerald-600" : "text-muted")}>{verification?.valid ? "Chain verified" : "Not yet verified"}</span></div>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-raised/40 p-3 text-[10px] leading-relaxed text-muted">
              Audit records are immutable. If a correction is required, a new compensating event is appended and linked to the original.
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
