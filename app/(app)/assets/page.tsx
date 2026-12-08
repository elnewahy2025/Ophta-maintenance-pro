"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { statusTone } from "@/lib/selectors";
import { cn, daysUntil, downloadCsv, dueLabel, fmtDate, money , downloadPdf } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select, type Tone } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { DeviceModal } from "@/components/device-modal";
import { QrCode } from "@/components/qr";

const categoryIcon = (category: string): IconName => {
  const value = category.toLowerCase();
  if (/oct|fundus|retina|angiograph|image|camera/.test(value)) return "eye";
  if (/slit|biomicroscope|topograph|pachymet|specular|cornea|anterior/.test(value)) return "scan";
  if (/laser|phaco|vitrectom|surgical|cross-link|cryo/.test(value)) return "zap";
  if (/field|perimeter|tonomet|glaucoma/.test(value)) return "gauge";
  if (/ultrasound|a-scan|b-scan|biomet|electroretin|erg|vep/.test(value)) return "activity";
  if (/refract|keratometer|phoropter|lensmeter|retinoscope|acuity|projector|pupillometer/.test(value)) return "eye";
  if (/microscope|autoclave|steriliz|instrument|chair|stand/.test(value)) return "tool";
  if (/low vision|synoptophore|orthoptic/.test(value)) return "book";
  return "monitor";
};

const criticalityTone = (value: string): Tone => value === "High" ? "danger" : value === "Medium" ? "warn" : "neutral";

export default function AssetsPage() {
  const router = useRouter();
  const { state, notify, canWrite } = useStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [criticality, setCriticality] = useState("all");
  const [view, setView] = useState<"list" | "grid">("list");
  const [modalOpen, setModalOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanValue, setScanValue] = useState("");

  const siteId = state.settings.activeSite;
  const scoped = useMemo(() => state.devices.filter((device) => siteId === "all" || device.siteId === siteId), [state.devices, siteId]);
  const sites = useMemo(() => new Map(state.sites.map((site) => [site.id, site])), [state.sites]);
  const categories = useMemo(() => [...new Set(scoped.map((device) => device.category))].sort(), [scoped]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return scoped.filter((device) => {
      const matchText = !text || `${device.name} ${device.tag} ${device.manufacturer} ${device.model} ${device.serial} ${device.department}`.toLowerCase().includes(text);
      return matchText &&
        (category === "all" || device.category === category) &&
        (status === "all" || device.status === status) &&
        (criticality === "all" || device.criticality === criticality);
    });
  }, [scoped, query, category, status, criticality]);

  const operational = scoped.filter((device) => device.status === "Operational").length;
  const warranty = scoped.filter((device) => { const days = daysUntil(device.warrantyEnd); return days >= 0 && days <= 60; }).length;
  const value = scoped.reduce((sum, device) => sum + device.purchaseValue, 0);
  const pmDue = scoped.filter((device) => daysUntil(device.nextPm) <= 14).length;

  const exportCsv = () => {
    downloadCsv("optra-assets.csv",
      ["Tag", "Name", "Manufacturer", "Model", "Serial", "Category", "Site", "Department", "Status", "Criticality", "Next PM", "Warranty end", "Value"],
      filtered.map((device) => [device.tag, device.name, device.manufacturer, device.model, device.serial, device.category, sites.get(device.siteId)?.short ?? "", device.department, device.status, device.criticality, device.nextPm, device.warrantyEnd, device.purchaseValue])
    );
    notify("Asset export downloaded", "info");
  };

  const scan = () => {
    const needle = scanValue.trim().toLowerCase();
    const match = state.devices.find((device) => `${device.tag} ${device.serial} ${device.id}`.toLowerCase().includes(needle));
    if (!match) return notify("No asset matched that code", "warning");
    setScanOpen(false);
    setScanValue("");
    router.push(`/assets/${match.id}`);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Asset lifecycle"
        title="Asset Registry"
        description="A complete digital record for every asset — identity, location, warranty, service history, and compliance evidence."
        actions={
          <>
            <Button icon="qr" onClick={() => setScanOpen(true)}>Scan QR</Button>
            <Button variant="secondary" onClick={async ()=>{ try{ await downloadPdf("devices","asset-register.pdf"); notify("PDF downloaded","success"); }catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}><Icon name="download" size={14}/> Export PDF</Button>
          <Button icon="download" onClick={exportCsv}>Export CSV</Button>
            <Button variant="primary" icon="plus" onClick={() => setModalOpen(true)} disabled={!canWrite}>Add asset</Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Commissioned assets", value: scoped.length, hint: "in current site scope", icon: "monitor" as IconName, cls: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" },
          { label: "Operational", value: `${Math.round((operational / Math.max(1, scoped.length)) * 100)}%`, hint: `${operational} of ${scoped.length} available`, icon: "checkCircle" as IconName, cls: "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" },
          { label: "Warranty expiring", value: warranty, hint: "within 60 days", icon: "shield" as IconName, cls: "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" },
          { label: "Book value", value: money(value, true), hint: "original purchase value", icon: "database" as IconName, cls: "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300" }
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
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
          <SearchInput value={query} onChange={setQuery} placeholder="Search name, tag, serial, model…" className="w-full sm:w-[280px]" />
          <Select value={category} onChange={(event) => setCategory(event.target.value)} className="w-full sm:w-[150px]">
            <option value="all">All categories</option>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </Select>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full sm:w-[136px]">
            <option value="all">All statuses</option>
            {["Operational", "In Maintenance", "Fault", "Retired"].map((item) => <option key={item}>{item}</option>)}
          </Select>
          <Select value={criticality} onChange={(event) => setCriticality(event.target.value)} className="w-full sm:w-[130px]">
            <option value="all">All criticality</option>
            {["High", "Medium", "Low"].map((item) => <option key={item}>{item}</option>)}
          </Select>
          <div className="ml-auto flex items-center gap-1 rounded-lg border border-line bg-raised p-0.5">
            <button onClick={() => setView("list")} className={cn("flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition", view === "list" ? "bg-surface text-ink shadow-sm" : "text-muted")}><Icon name="list" size={13} /> List</button>
            <button onClick={() => setView("grid")} className={cn("flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition", view === "grid" ? "bg-surface text-ink shadow-sm" : "text-muted")}><Icon name="grid" size={13} /> Grid</button>
          </div>
        </div>

        {view === "list" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left">
              <thead>
                <tr className="border-b border-line bg-raised/50 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                  <th className="px-5 py-2.5">Asset</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Location</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Criticality</th>
                  <th className="px-3 py-2.5">Next PM</th>
                  <th className="px-3 py-2.5">Warranty</th>
                  <th className="px-5 py-2.5 text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((device) => {
                  const days = daysUntil(device.nextPm);
                  return (
                    <tr key={device.id} className="group cursor-pointer border-b border-line/70 last:border-0 hover:bg-raised/50" onClick={() => router.push(`/assets/${device.id}`)}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-raised text-muted ring-1 ring-line"><Icon name={categoryIcon(device.category)} size={15} /></span>
                          <div>
                            <div className="text-[12.5px] font-semibold text-ink group-hover:text-brand">{device.name}</div>
                            <div className="text-[10px] text-muted">{device.tag} · {device.manufacturer} {device.model}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[11.5px] text-muted">{device.category}</td>
                      <td className="px-3 py-3">
                        <div className="text-[11.5px] text-ink">{sites.get(device.siteId)?.short}</div>
                        <div className="text-[10px] text-muted">{device.department}</div>
                      </td>
                      <td className="px-3 py-3"><Badge tone={statusTone(device.status)} dot>{device.status}</Badge></td>
                      <td className="px-3 py-3"><Badge tone={criticalityTone(device.criticality)}>{device.criticality}</Badge></td>
                      <td className="px-3 py-3">
                        <div className={cn("text-[11.5px] font-medium", days < 0 ? "text-rose-600 dark:text-rose-400" : "text-ink")}>{fmtDate(device.nextPm, { month: "short", day: "numeric" })}</div>
                        <div className={cn("text-[10px]", days < 0 ? "text-rose-500" : "text-muted")}>{dueLabel(device.nextPm)}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-[11.5px] text-ink">{fmtDate(device.warrantyEnd, { month: "short", year: "numeric" })}</div>
                        <div className="text-[10px] text-muted">{device.warrantyEnd ? (daysUntil(device.warrantyEnd) < 0 ? "Expired" : `${daysUntil(device.warrantyEnd)} days left`) : "Not recorded"}</div>
                      </td>
                      <td className="px-5 py-3 text-right text-[11.5px] font-medium tabular text-ink">{money(device.purchaseValue)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && <EmptyState icon="monitor" title="No assets match those filters" description="Try clearing the search or adding a new device to the registry." action={<Button variant="primary" icon="plus" onClick={() => setModalOpen(true)}>Add asset</Button>} />}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((device) => (
              <Link key={device.id} href={`/assets/${device.id}`} className="group rounded-xl border border-line bg-surface p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-raised text-muted ring-1 ring-line"><Icon name={categoryIcon(device.category)} size={19} /></span>
                  <Badge tone={statusTone(device.status)} dot>{device.status}</Badge>
                </div>
                <div className="mt-3 text-[13px] font-semibold text-ink group-hover:text-brand">{device.name}</div>
                <div className="text-[10.5px] text-muted">{device.tag} · {device.manufacturer} {device.model}</div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-[10px]">
                  <div><div className="text-muted">Location</div><div className="mt-0.5 font-medium text-ink">{sites.get(device.siteId)?.short}</div></div>
                  <div><div className="text-muted">Next PM</div><div className={cn("mt-0.5 font-medium", daysUntil(device.nextPm) < 0 ? "text-rose-600" : "text-ink")}>{fmtDate(device.nextPm, { month: "short", day: "numeric" })}</div></div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <Badge tone={criticalityTone(device.criticality)}>{device.criticality} criticality</Badge>
                  <span className="text-[10.5px] font-semibold tabular text-muted">{money(device.purchaseValue, true)}</span>
                </div>
              </Link>
            ))}
            {filtered.length === 0 && <div className="sm:col-span-2 xl:col-span-3"><EmptyState icon="monitor" title="No assets match those filters" /></div>}
          </div>
        )}
      </Card>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-muted">
        <span>{filtered.length} of {scoped.length} assets · {pmDue} PMs due within 14 days</span>
        <span>Tag prefixes follow department conventions · OEM serials validated on entry</span>
      </div>

      <DeviceModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={(id) => router.push(`/assets/${id}`)} />

      <Modal open={scanOpen} onClose={() => setScanOpen(false)} title="Scan asset QR" subtitle="Point a handheld scanner at the asset label, or paste the tag below." size="sm"
        footer={<><Button onClick={() => setScanOpen(false)}>Cancel</Button><Button variant="primary" icon="qr" onClick={scan}>Locate asset</Button></>}>
        <div className="flex flex-col items-center gap-5">
          <div className="rounded-xl border border-dashed border-line bg-raised/50 p-4">
            <QrCode value={state.devices[0]?.tag ?? "OPTRA"} size={150} />
          </div>
          <div className="w-full">
            <Field label="Asset tag or serial">
              <Input value={scanValue} onChange={(event) => setScanValue(event.target.value)} placeholder="e.g. CMP-1001" onKeyDown={(event) => { if (event.key === "Enter") scan(); }} />
            </Field>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {state.devices.slice(0, 4).map((device) => (
                <button key={device.id} onClick={() => setScanValue(device.tag)} className="rounded-md border border-line bg-surface px-2 py-1 text-[10px] font-medium text-muted transition hover:border-brand/30 hover:text-brand">{device.tag}</button>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
