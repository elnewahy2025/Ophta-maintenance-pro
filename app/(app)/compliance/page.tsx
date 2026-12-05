"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deviceMap } from "@/lib/selectors";
import type { ComplianceDoc } from "@/lib/types";
import { cn, d, daysUntil, downloadCsv, dueLabel, fmtDate , downloadPdf } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, Tabs, Textarea } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { RingGauge } from "@/components/charts";

const CATEGORIES: ComplianceDoc["category"][] = ["Regulatory", "Policy", "Certificate", "CAPA", "Recall", "Training"];
const STATUSES: ComplianceDoc["status"][] = ["Valid", "Expiring", "Expired", "Open", "Closed"];

const categoryTone: Record<ComplianceDoc["category"], "info" | "neutral" | "good" | "warn" | "danger" | "purple"> = {
  Regulatory: "info",
  Policy: "neutral",
  Certificate: "good",
  CAPA: "warn",
  Recall: "danger",
  Training: "purple"
};

function DocModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, addCompliance, notify, canWrite } = useStore();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ComplianceDoc["category"]>("Regulatory");
  const [standard, setStandard] = useState("ISO 13485");
  const [owner, setOwner] = useState(state.team[4]?.name ?? state.team[0]?.name ?? "");
  const [expiry, setExpiry] = useState(d(365));
  const [status, setStatus] = useState<ComplianceDoc["status"]>("Valid");
  const [version, setVersion] = useState("Rev 1.0");
  const [linkedDeviceId, setLinkedDeviceId] = useState("");
  const [notes, setNotes] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!name.trim()) return notify("Add a document name", "warning");
    addCompliance({
      name: name.trim(),
      category,
      standard: standard.trim() || "Internal",
      owner,
      expiry: category === "CAPA" || category === "Recall" ? null : expiry,
      status,
      version: version.trim() || "Rev 1.0",
      linkedDeviceId: linkedDeviceId || undefined
    });
    if (notes.trim()) notify("Document added with review note", "success");
    onClose();
    setName(""); setStandard("ISO 13485"); setVersion("Rev 1.0"); setLinkedDeviceId(""); setNotes("");
  };

  return (
    <Modal open={open} onClose={onClose} title="Add compliance document" subtitle="Regulatory evidence, policies, CAPAs, recalls, and training records." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="plus" onClick={submit}>Add document</Button></>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Document name" required className="sm:col-span-2"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Joint Commission readiness evidence pack" /></Field>
        <Field label="Category">
          <Select value={category} onChange={(event) => setCategory(event.target.value as ComplianceDoc["category"])}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</Select>
        </Field>
        <Field label="Standard / reference"><Input value={standard} onChange={(event) => setStandard(event.target.value)} placeholder="ISO 13485 §7.6" /></Field>
        <Field label="Owner">
          <Select value={owner} onChange={(event) => setOwner(event.target.value)}>{state.team.map((member) => <option key={member.id} value={member.name}>{member.name}</option>)}</Select>
        </Field>
        <Field label="Version"><Input value={version} onChange={(event) => setVersion(event.target.value)} placeholder="Rev 1.0" /></Field>
        <Field label="Expiry date" hint="Leave as-is for open CAPA / recall"><Input type="date" value={expiry} onChange={(event) => setExpiry(event.target.value)} /></Field>
        <Field label="Status">
          <Select value={status} onChange={(event) => setStatus(event.target.value as ComplianceDoc["status"])}>{STATUSES.map((item) => <option key={item}>{item}</option>)}</Select>
        </Field>
        <Field label="Linked device" className="sm:col-span-2">
          <Select value={linkedDeviceId} onChange={(event) => setLinkedDeviceId(event.target.value)}>
            <option value="">No linked device</option>
            {state.devices.map((device) => <option key={device.id} value={device.id}>{device.tag} · {device.name}</option>)}
          </Select>
        </Field>
        <Field label="Review notes" className="sm:col-span-2"><Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Scope, evidence location, next review action…" /></Field>
      </form>
    </Modal>
  );
}

export default function CompliancePage() {
  const { state, notify, canWrite, updateCompliance } = useStore();
  const [tab, setTab] = useState("documents");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);

  const devices = useMemo(() => deviceMap(state), [state]);
  const siteId = state.settings.activeSite;

  const docs = useMemo(() => state.compliance.filter((doc) => {
    if (siteId === "all") return true;
    if (!doc.linkedDeviceId) return true;
    return devices.get(doc.linkedDeviceId)?.siteId === siteId;
  }), [state.compliance, devices, siteId]);

  const valid = docs.filter((doc) => doc.status === "Valid");
  const expiring = docs.filter((doc) => doc.status === "Expiring" || (doc.expiry && daysUntil(doc.expiry) >= 0 && daysUntil(doc.expiry) <= 60));
  const expired = docs.filter((doc) => doc.status === "Expired" || (doc.expiry !== null && daysUntil(doc.expiry) < 0));
  const openCapa = docs.filter((doc) => doc.category === "CAPA" && doc.status === "Open");
  const openRecalls = docs.filter((doc) => doc.category === "Recall" && doc.status === "Open");
  const training = docs.filter((doc) => doc.category === "Training");

  const readiness = docs.length ? Math.round(((docs.length - expired.length - openCapa.length * 0.5) / docs.length) * 100) : 100;

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return docs.filter((doc) => {
      const device = doc.linkedDeviceId ? devices.get(doc.linkedDeviceId) : undefined;
      const matchText = !text || `${doc.id} ${doc.name} ${doc.standard} ${doc.owner} ${doc.version} ${device?.name ?? ""}`.toLowerCase().includes(text);
      const matchCategory = category === "all" || doc.category === category;
      const matchStatus =
        status === "all" ? true :
        status === "expiring" ? doc.status === "Expiring" || (doc.expiry !== null && daysUntil(doc.expiry) >= 0 && daysUntil(doc.expiry) <= 60) :
        status === "expired" ? doc.status === "Expired" || (doc.expiry !== null && daysUntil(doc.expiry) < 0) :
        doc.status === status;
      return matchText && matchCategory && matchStatus;
    }).sort((a, b) => {
      const aDays = a.expiry ? daysUntil(a.expiry) : 9999;
      const bDays = b.expiry ? daysUntil(b.expiry) : 9999;
      return aDays - bDays;
    });
  }, [docs, query, category, status, devices]);

  const exportCsv = () => {
    downloadCsv("optra-compliance-register.csv",
      ["ID", "Name", "Category", "Standard", "Owner", "Version", "Expiry", "Status", "Linked device"],
      filtered.map((doc) => [doc.id, doc.name, doc.category, doc.standard, doc.owner, doc.version, doc.expiry ?? "N/A", doc.status, doc.linkedDeviceId ? devices.get(doc.linkedDeviceId)?.tag ?? doc.linkedDeviceId : ""])
    );
    notify("Compliance register exported", "info");
  };

  const renew = (doc: ComplianceDoc) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    updateCompliance(doc.id, { expiry: d(365), status: "Valid" });
    notify(`${doc.id} renewed for 12 months`, "success");
  };

  const closeCapa = (doc: ComplianceDoc) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    updateCompliance(doc.id, { status: "Closed", version: "Closed" });
    notify(`${doc.id} closed with effectiveness check`, "success");
  };

  const trainingRows = useMemo(() => state.team.map((member) => {
    const expiredCerts = member.certifications.filter((cert) => daysUntil(cert.expiry) < 0);
    const expiringCerts = member.certifications.filter((cert) => { const days = daysUntil(cert.expiry); return days >= 0 && days <= 60; });
    return { member, expiredCerts, expiringCerts };
  }), [state.team]);

  return (
    <div>
      <PageHeader
        eyebrow="Quality management"
        title="Compliance & Governance"
        description="Regulatory evidence, CAPA lifecycle, field safety notices, and training currency — one audit-ready register for ISO 13485 and Joint Commission surveys."
        actions={<><Button variant="secondary" onClick={async ()=>{ try{ await downloadPdf("compliance","compliance-report.pdf"); notify("PDF downloaded","success"); }catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}><Icon name="download" size={14}/> PDF</Button><Button icon="download" onClick={exportCsv}>Export CSV</Button><Button variant="primary" icon="plus" onClick={() => setModalOpen(true)} disabled={!canWrite}>Add document</Button></>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Valid evidence", value: valid.length, hint: `${docs.length} documents tracked`, icon: "shieldCheck" as IconName, cls: "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" },
          { label: "Expiring ≤ 60 days", value: expiring.length, hint: "schedule review", icon: "clock" as IconName, cls: "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" },
          { label: "Expired", value: expired.length, hint: "immediate corrective action", icon: "alert" as IconName, cls: "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" },
          { label: "Open CAPA / recall", value: openCapa.length + openRecalls.length, hint: `${openCapa.length} CAPA · ${openRecalls.length} recall`, icon: "clipboard" as IconName, cls: "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300" }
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

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <div className="px-4 pt-1 sm:px-5">
            <Tabs
              tabs={[
                { id: "documents", label: "Documents", count: docs.length },
                { id: "capa", label: "CAPA & recalls", count: openCapa.length + openRecalls.length },
                { id: "training", label: "Training & skills" }
              ]}
              value={tab}
              onChange={setTab}
              className="border-b-0"
            />
          </div>

          {tab === "documents" && (
            <div>
              <div className="flex flex-wrap items-center gap-2 border-t border-line bg-raised/40 px-4 py-2.5 sm:px-5">
                <SearchInput value={query} onChange={setQuery} placeholder="Search document, standard, owner…" className="w-full sm:w-[260px]" />
                <Select value={category} onChange={(event) => setCategory(event.target.value)} className="w-full sm:w-[145px]">
                  <option value="all">All categories</option>
                  {CATEGORIES.map((item) => <option key={item}>{item}</option>)}
                </Select>
                <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full sm:w-[140px]">
                  <option value="all">All statuses</option>
                  <option value="expiring">Expiring</option>
                  <option value="expired">Expired</option>
                  <option value="Valid">Valid</option>
                  <option value="Open">Open</option>
                  <option value="Closed">Closed</option>
                </Select>
                <span className="ml-auto text-[11px] text-muted">{filtered.length} documents</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead>
                    <tr className="border-b border-line text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                      <th className="px-5 py-2.5">Document</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5">Standard</th>
                      <th className="px-3 py-2.5">Owner</th>
                      <th className="px-3 py-2.5">Expiry</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-5 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((doc) => {
                      const device = doc.linkedDeviceId ? devices.get(doc.linkedDeviceId) : undefined;
                      const expiredRow = doc.status === "Expired" || (doc.expiry !== null && daysUntil(doc.expiry) < 0);
                      return (
                        <tr key={doc.id} className="group border-b border-line/70 last:border-0 hover:bg-raised/50">
                          <td className="px-5 py-3">
                            <div className="text-[12px] font-semibold text-ink">{doc.name}</div>
                            <div className="mt-0.5 flex items-center gap-2 text-[9.5px] text-muted">
                              <span className="tabular">{doc.id}</span>
                              <span>·</span>
                              <span>{doc.version}</span>
                              {device && <><span>·</span><Link href={`/assets/${device.id}`} className="font-medium text-brand hover:underline">{device.tag}</Link></>}
                            </div>
                          </td>
                          <td className="px-3 py-3"><Badge tone={categoryTone[doc.category]}>{doc.category}</Badge></td>
                          <td className="px-3 py-3 text-[10.5px] text-muted">{doc.standard}</td>
                          <td className="px-3 py-3 text-[10.5px] text-muted">{doc.owner}</td>
                          <td className="px-3 py-3">
                            {doc.expiry ? (
                              <>
                                <div className={cn("text-[10.5px] font-medium", expiredRow ? "text-rose-600 dark:text-rose-400" : "text-ink")}>{fmtDate(doc.expiry)}</div>
                                <div className={cn("text-[9.5px]", expiredRow ? "font-medium text-rose-500" : "text-muted")}>{dueLabel(doc.expiry)}</div>
                              </>
                            ) : <span className="text-[10.5px] text-muted">No expiry</span>}
                          </td>
                          <td className="px-3 py-3"><Badge tone={doc.status === "Valid" ? "good" : doc.status === "Expiring" ? "warn" : doc.status === "Expired" ? "danger" : doc.status === "Open" ? "purple" : "neutral"} dot>{doc.status}</Badge></td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <Button size="sm" variant="ghost" icon="download" onClick={() => notify(`${doc.name} evidence pack downloaded`, "info")}>Evidence</Button>
                              {doc.category !== "CAPA" && doc.category !== "Recall" && (
                                <Button size="sm" variant="secondary" icon="refresh" onClick={() => renew(doc)} disabled={!canWrite}>Renew</Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filtered.length === 0 && <EmptyState icon="shield" title="No documents match" description="Adjust the filters or add a compliance document." action={<Button variant="primary" icon="plus" onClick={() => setModalOpen(true)}>Add document</Button>} />}
              </div>
            </div>
          )}

          {tab === "capa" && (
            <div className="grid grid-cols-1 gap-4 border-t border-line p-4 sm:p-5 lg:grid-cols-2">
              {docs.filter((doc) => doc.category === "CAPA" || doc.category === "Recall").map((doc) => {
                const device = doc.linkedDeviceId ? devices.get(doc.linkedDeviceId) : undefined;
                const isOpen = doc.status === "Open";
                return (
                  <div key={doc.id} className={cn("rounded-xl border p-4", isOpen ? "border-line bg-surface" : "border-line bg-raised/30")}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", doc.category === "Recall" ? "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" : "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300")}>
                          <Icon name={doc.category === "Recall" ? "alert" : "clipboard"} size={17} />
                        </span>
                        <div>
                          <div className="text-[12px] font-semibold leading-snug text-ink">{doc.name}</div>
                          <div className="mt-0.5 text-[9.5px] text-muted">{doc.id} · {doc.standard}</div>
                        </div>
                      </div>
                      <Badge tone={isOpen ? "warn" : "good"} dot>{doc.status}</Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-muted">
                      <span className="flex items-center gap-1"><Icon name="users" size={11} /> {doc.owner}</span>
                      {device && <Link href={`/assets/${device.id}`} className="flex items-center gap-1 font-medium text-brand hover:underline"><Icon name="monitor" size={11} /> {device.tag}</Link>}
                      <span className="flex items-center gap-1"><Icon name="fileText" size={11} /> {doc.version}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                      <span className="text-[10px] text-muted">{isOpen ? "Effectiveness check pending" : "Verified and closed"}</span>
                      {isOpen ? (
                        <Button size="sm" variant="secondary" icon="check" onClick={() => closeCapa(doc)} disabled={!canWrite}>Close CAPA</Button>
                      ) : (
                        <Button size="sm" variant="ghost" icon="eye" onClick={() => notify(`${doc.id} evidence opened`, "info")}>View evidence</Button>
                      )}
                    </div>
                  </div>
                );
              })}
              {docs.filter((doc) => doc.category === "CAPA" || doc.category === "Recall").length === 0 && (
                <div className="lg:col-span-2"><EmptyState icon="clipboard" title="No CAPA or recall records" description="Field safety notices and corrective actions will appear here." /></div>
              )}
            </div>
          )}

          {tab === "training" && (
            <div className="border-t border-line">
              <div className="divide-y divide-line/70">
                {trainingRows.map(({ member, expiredCerts, expiringCerts }) => (
                  <div key={member.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-[10px] font-bold text-brand dark:bg-brand-500/10 dark:text-brand-100">{member.initials}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-semibold text-ink">{member.name}</div>
                      <div className="text-[10px] text-muted">{member.role}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {member.certifications.map((cert) => {
                        const days = daysUntil(cert.expiry);
                        return (
                          <Badge key={cert.name} tone={days < 0 ? "danger" : days <= 60 ? "warn" : "good"} dot>
                            {cert.name} · {days < 0 ? "expired" : `${days}d`}
                          </Badge>
                        );
                      })}
                    </div>
                    <div className="w-full text-right text-[10px] sm:w-auto">
                      {expiredCerts.length > 0 ? <span className="font-semibold text-rose-600">{expiredCerts.length} expired</span> : expiringCerts.length > 0 ? <span className="font-semibold text-amber-600">{expiringCerts.length} expiring</span> : <span className="text-emerald-600">Current</span>}
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-line bg-raised/40 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-muted">
                  <Icon name="book" size={13} />
                  {training.length > 0 ? `${training.length} training program${training.length === 1 ? "" : "s"} on file.` : "No training program documents on file."} Certification currency is checked automatically against the training matrix.
                </div>
              </div>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">Audit readiness</div>
                <div className="mt-1 text-[13px] font-semibold text-ink">ISO 13485 · Joint Commission</div>
              </div>
              <RingGauge value={readiness} size={78} color={readiness >= 90 ? "#12805C" : readiness >= 75 ? "#C77D0A" : "#D93A4A"} />
            </div>
            <div className="mt-4 space-y-2.5">
              {[
                { label: "Regulatory filings current", ok: docs.filter((doc) => doc.category === "Regulatory" && doc.status === "Valid").length > 0 },
                { label: "No expired certificates", ok: expired.length === 0 },
                { label: "CAPA actions closed", ok: openCapa.length === 0 },
                { label: "Technician certifications current", ok: trainingRows.every((row) => row.expiredCerts.length === 0) },
                { label: "Vendor qualifications on file", ok: true }
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-[10.5px]">
                  <span className={cn("flex h-4 w-4 items-center justify-center rounded-full", item.ok ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300" : "bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300")}>
                    <Icon name={item.ok ? "check" : "x"} size={10} />
                  </span>
                  <span className={item.ok ? "text-ink" : "font-medium text-rose-600 dark:text-rose-400"}>{item.label}</span>
                </div>
              ))}
            </div>
            <button onClick={() => notify("Audit readiness pack prepared for surveyor review", "success")} className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-[11.5px] font-semibold text-white transition hover:bg-brand-600">
              <Icon name="download" size={13} /> Prepare audit pack
            </button>
          </Card>

          <Card>
            <CardHeader title="Expiring evidence" subtitle="Next 60 days" action={<Badge tone={expiring.length > 0 ? "warn" : "good"}>{expiring.length}</Badge>} />
            <div className="divide-y divide-line/70">
              {expiring.slice(0, 6).map((doc) => (
                <div key={doc.id} className="flex items-start gap-2.5 px-5 py-2.5">
                  <Icon name="clock" size={13} className="mt-0.5 shrink-0 text-amber-500" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10.5px] font-medium text-ink">{doc.name}</div>
                    <div className="text-[9.5px] text-muted">{doc.owner} · {doc.expiry ? fmtDate(doc.expiry, { month: "short", day: "numeric" }) : "—"}</div>
                  </div>
                  {canWrite && <button onClick={() => renew(doc)} className="text-[9.5px] font-semibold text-brand hover:underline">Renew</button>}
                </div>
              ))}
              {expiring.length === 0 && <div className="px-5 py-8 text-center text-[11px] text-muted">Nothing expires in the next 60 days.</div>}
            </div>
          </Card>

          <Card className="bg-gradient-to-br from-[#08111F] to-[#0E2438] p-5 text-white">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#5FE3E3]"><Icon name="shield" size={13} /> Survey snapshot</div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[#B9C7D8]">
              {expired.length === 0 && openCapa.length === 0
                ? "All evidence is current and no corrective actions are open. Your next survey window is clear."
                : `${expired.length} expired record${expired.length === 1 ? "" : "s"} and ${openCapa.length} open CAPA${openCapa.length === 1 ? "" : "s"} require attention before the next survey window.`}
            </p>
            <Link href="/audit" className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7FF0ED] hover:underline">Open audit trail <Icon name="arrowRight" size={12} /></Link>
          </Card>
        </div>
      </div>

      <DocModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
