"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deviceMap, siteMap } from "@/lib/selectors";
import type { Calibration } from "@/lib/types";
import { cn, dateOnly, daysUntil, downloadCsv, dueLabel, fmtDate, today , downloadPdf } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, Tabs, Textarea } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";

const STANDARDS = [
  "Reference pressure gauge 0–16 bar",
  "Reference calibration standard",
  "Combustion analyzer reference gas",
  "Vibration shaker reference",
  "Reference gauge — 23.50 mm",
  "Torque transducer calibration",
  "Flow meter reference 0–50 L/h",
  "Temperature reference probe",
  "Power quality analyzer reference",
  "Load test weight set",
  "Illumination lux meter"
];

function CalibrationModal({ open, onClose, deviceId }: { open: boolean; onClose: () => void; deviceId?: string }) {
  const { state, addCalibration, notify, canWrite } = useStore();
  const [device, setDevice] = useState(deviceId ?? state.devices[0]?.id ?? "");
  const [standard, setStandard] = useState(STANDARDS[0]);
  const [performedBy, setPerformedBy] = useState(state.team[1]?.name ?? "");
  const [date, setDate] = useState(today());
  const [nextDue, setNextDue] = useState(() => { const next = new Date(); next.setDate(next.getDate() + 365); return dateOnly(next); });
  const [result, setResult] = useState<Calibration["result"]>("Pass");
  const [certificate, setCertificate] = useState("");
  const [notes, setNotes] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!device) return notify("Select a device", "warning");
    addCalibration({
      deviceId: device,
      standard,
      performedBy,
      date,
      nextDue,
      result,
      certificate: certificate.trim() || `CERT-${Math.floor(100000 + Math.random() * 899999)}`,
      notes: notes.trim() || "Calibration completed. Readings within manufacturer tolerance."
    });
    onClose();
    setCertificate("");
    setNotes("");
  };

  return (
    <Modal open={open} onClose={onClose} title="Record calibration" subtitle="Attach NIST-traceable evidence to the device history file." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="plus" onClick={submit}>Save record</Button></>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Device" required className="sm:col-span-2">
          <Select value={device} onChange={(event) => setDevice(event.target.value)}>
            {state.devices.filter((item) => item.status !== "Retired").map((item) => <option key={item.id} value={item.id}>{item.tag} · {item.name}</option>)}
          </Select>
        </Field>
        <Field label="Reference standard" className="sm:col-span-2">
          <Select value={standard} onChange={(event) => setStandard(event.target.value)}>{STANDARDS.map((item) => <option key={item}>{item}</option>)}</Select>
        </Field>
        <Field label="Performed by">
          <Select value={performedBy} onChange={(event) => setPerformedBy(event.target.value)}>
            {[...state.team.map((member) => member.name), "Precision Cal Labs"].map((name) => <option key={name}>{name}</option>)}
          </Select>
        </Field>
        <Field label="Calibration date"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
        <Field label="Next due"><Input type="date" value={nextDue} onChange={(event) => setNextDue(event.target.value)} /></Field>
        <Field label="Result">
          <Select value={result} onChange={(event) => setResult(event.target.value as Calibration["result"])}>
            {["Pass", "Adjusted", "Fail"].map((item) => <option key={item}>{item}</option>)}
          </Select>
        </Field>
        <Field label="Certificate number" className="sm:col-span-2"><Input value={certificate} onChange={(event) => setCertificate(event.target.value)} placeholder="Auto-generated if left blank" /></Field>
        <Field label="Notes / as-found condition" className="sm:col-span-2"><Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="As-found readings, adjustments, uncertainties…" /></Field>
      </form>
    </Modal>
  );
}

export default function CalibrationPage() {
  const { state, notify, canWrite } = useStore();
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);

  const devices = useMemo(() => deviceMap(state), [state]);
  const sites = useMemo(() => siteMap(state), [state]);
  const siteId = state.settings.activeSite;
  const scopedDeviceIds = useMemo(() => new Set(state.devices.filter((device) => siteId === "all" || device.siteId === siteId).map((device) => device.id)), [state.devices, siteId]);
  const records = useMemo(() => state.calibrations.filter((cal) => scopedDeviceIds.has(cal.deviceId)), [state.calibrations, scopedDeviceIds]);

  const overdue = records.filter((cal) => daysUntil(cal.nextDue) < 0);
  const dueSoon = records.filter((cal) => { const days = daysUntil(cal.nextDue); return days >= 0 && days <= 30; });
  const failed = records.filter((cal) => cal.result !== "Pass");
  const passing = records.length ? ((records.length - failed.length) / records.length) * 100 : 100;

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return records.filter((cal) => {
      const device = devices.get(cal.deviceId);
      const matchText = !text || `${cal.id} ${cal.standard} ${cal.performedBy} ${cal.certificate} ${device?.name ?? ""} ${device?.tag ?? ""}`.toLowerCase().includes(text);
      const matchResult = result === "all" || cal.result === result;
      const matchTab =
        tab === "all" ? true :
        tab === "due" ? daysUntil(cal.nextDue) <= 30 :
        tab === "failed" ? cal.result !== "Pass" :
        tab === "current" ? daysUntil(cal.nextDue) >= 0 && cal.result === "Pass" : true;
      return matchText && matchResult && matchTab;
    }).sort((a, b) => new Date(a.nextDue).getTime() - new Date(b.nextDue).getTime());
  }, [records, query, result, tab, devices]);

  const exportCsv = () => {
    downloadCsv("optra-calibration.csv",
      ["Certificate", "Device", "Tag", "Site", "Standard", "Performed by", "Date", "Next due", "Result", "Notes"],
      filtered.map((cal) => {
        const device = devices.get(cal.deviceId);
        return [cal.certificate, device?.name ?? "", device?.tag ?? "", sites.get(device?.siteId ?? "")?.short ?? "", cal.standard, cal.performedBy, cal.date, cal.nextDue, cal.result, cal.notes];
      })
    );
    notify("Calibration register exported", "info");
  };

  const standardUsage = useMemo(() => {
    const map = new Map<string, number>();
    records.forEach((cal) => map.set(cal.standard, (map.get(cal.standard) ?? 0) + 1));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [records]);

  return (
    <div>
      <PageHeader
        eyebrow="Metrology & traceability"
        title="Calibration"
        description="NIST-traceable calibration evidence, certificate expiry forecasting, and as-found / as-left records for every production and facility system."
        actions={<><Button variant="secondary" onClick={async ()=>{ try{ await downloadPdf("calibration","calibration-report.pdf"); notify("PDF downloaded","success"); }catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}><Icon name="download" size={14}/> PDF</Button><Button icon="download" onClick={exportCsv}>Export CSV</Button><Button variant="primary" icon="plus" onClick={() => setModalOpen(true)} disabled={!canWrite}>Log calibration</Button></>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Current certificates", value: `${passing.toFixed(0)}%`, hint: `${records.length - failed.length} passing records`, icon: "shieldCheck" as IconName, cls: "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" },
          { label: "Due within 30 days", value: dueSoon.length, hint: "schedule the lab window", icon: "calendar" as IconName, cls: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" },
          { label: "Overdue", value: overdue.length, hint: "calibration interval exceeded", icon: "alert" as IconName, cls: "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" },
          { label: "Adjusted / failed", value: failed.length, hint: "requires engineering review", icon: "activity" as IconName, cls: "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" }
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
                { id: "all", label: "All records", count: records.length },
                { id: "due", label: "Due soon", count: dueSoon.length + overdue.length },
                { id: "failed", label: "Adjusted / failed", count: failed.length },
                { id: "current", label: "Current", count: records.filter((cal) => daysUntil(cal.nextDue) >= 0 && cal.result === "Pass").length }
              ]}
              value={tab}
              onChange={setTab}
              className="border-b-0"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 border-b border-t border-line bg-raised/40 px-4 py-2.5 sm:px-5">
            <SearchInput value={query} onChange={setQuery} placeholder="Search certificate, standard, device…" className="w-full sm:w-[280px]" />
            <Select value={result} onChange={(event) => setResult(event.target.value)} className="w-full sm:w-[140px]">
              <option value="all">All results</option>
              {["Pass", "Adjusted", "Fail"].map((item) => <option key={item}>{item}</option>)}
            </Select>
            <span className="ml-auto text-[11px] text-muted">{filtered.length} records</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="border-b border-line text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                  <th className="px-5 py-2.5">Certificate</th>
                  <th className="px-3 py-2.5">Device</th>
                  <th className="px-3 py-2.5">Reference standard</th>
                  <th className="px-3 py-2.5">Performed</th>
                  <th className="px-3 py-2.5">Result</th>
                  <th className="px-3 py-2.5">Next due</th>
                  <th className="px-5 py-2.5 text-right">Evidence</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((cal) => {
                  const device = devices.get(cal.deviceId);
                  const days = daysUntil(cal.nextDue);
                  return (
                    <tr key={cal.id} className="group border-b border-line/70 last:border-0 hover:bg-raised/50">
                      <td className="px-5 py-3">
                        <div className="font-mono text-[10.5px] font-semibold text-ink">{cal.certificate}</div>
                        <div className="text-[9.5px] text-muted">{cal.id} · {fmtDate(cal.date)}</div>
                      </td>
                      <td className="px-3 py-3">
                        <Link href={`/assets/${cal.deviceId}`} className="block text-[11.5px] font-semibold text-ink hover:text-brand">{device?.name}</Link>
                        <div className="text-[10px] text-muted">{device?.tag} · {sites.get(device?.siteId ?? "")?.short}</div>
                      </td>
                      <td className="px-3 py-3 text-[10.5px] text-muted">{cal.standard}</td>
                      <td className="px-3 py-3 text-[10.5px] text-muted">{cal.performedBy}</td>
                      <td className="px-3 py-3"><Badge tone={cal.result === "Pass" ? "good" : cal.result === "Adjusted" ? "warn" : "danger"} dot>{cal.result}</Badge></td>
                      <td className="px-3 py-3">
                        <div className={cn("text-[11px] font-medium", days < 0 ? "text-rose-600 dark:text-rose-400" : days <= 30 ? "text-amber-600 dark:text-amber-400" : "text-ink")}>{fmtDate(cal.nextDue)}</div>
                        <div className={cn("text-[9.5px]", days < 0 ? "font-medium text-rose-500" : "text-muted")}>{dueLabel(cal.nextDue)}</div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button onClick={() => notify(`Certificate ${cal.certificate} downloaded`, "info")} className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-brand hover:underline"><Icon name="download" size={12} /> PDF</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && <EmptyState icon="target" title="No calibration records match" description="Adjust the filters or record a new calibration." action={<Button variant="primary" icon="plus" onClick={() => setModalOpen(true)}>Log calibration</Button>} />}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Traceability chain" subtitle="Reference standards in active use" />
            <div className="space-y-3 px-5 py-4">
              {standardUsage.map(([standard, count]) => (
                <div key={standard} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand dark:bg-brand-500/10 dark:text-brand-100"><Icon name="target" size={14} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-medium leading-snug text-ink">{standard}</div>
                    <div className="text-[9.5px] text-muted">{count} record{count === 1 ? "" : "s"} · calibration lab qualified</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-line px-5 py-3">
              <div className="flex items-center gap-2 text-[10px] text-muted"><Icon name="shieldCheck" size={13} className="text-emerald-600" /> ISO/IEC 17025 accredited reference standards</div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Upcoming calibration window" subtitle="Next 30 days" action={<Badge tone="info">{dueSoon.length}</Badge>} />
            <div className="divide-y divide-line/70">
              {dueSoon.slice(0, 5).map((cal) => {
                const device = devices.get(cal.deviceId);
                return (
                  <div key={cal.id} className="flex items-center gap-2.5 px-5 py-2.5">
                    <Icon name="calendar" size={14} className="text-muted" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-medium text-ink">{device?.tag} · {device?.name}</div>
                      <div className="text-[9.5px] text-muted">{cal.standard}</div>
                    </div>
                    <span className="shrink-0 text-[9.5px] font-semibold text-amber-600">{fmtDate(cal.nextDue, { month: "short", day: "numeric" })}</span>
                  </div>
                );
              })}
              {dueSoon.length === 0 && <div className="px-5 py-8 text-center text-[11px] text-muted">No calibrations due in the next 30 days.</div>}
            </div>
          </Card>

          <Card className="bg-gradient-to-br from-[#08111F] to-[#0E2438] p-5 text-white">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#5FE3E3]"><Icon name="sparkles" size={13} /> Compliance insight</div>
            <p className="mt-2 text-[12px] leading-relaxed text-[#B9C7D8]">
              Every calibration record is linked to its asset history file. Certificates are retained for 10 years and can be produced for Joint Commission or MDR audits in one click.
            </p>
            <button onClick={() => notify("Calibration audit pack prepared", "success")} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/15">
              Prepare audit pack <Icon name="arrowRight" size={12} />
            </button>
          </Card>
        </div>
      </div>

      <CalibrationModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
