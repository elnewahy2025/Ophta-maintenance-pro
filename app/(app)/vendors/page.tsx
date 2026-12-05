"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { vendorMap } from "@/lib/selectors";
import type { Contract, Vendor } from "@/lib/types";
import { cn, d, daysUntil, downloadCsv, dueLabel, fmtDate, money , downloadPdf } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, Drawer, EmptyState, Field, Input, Modal, PageHeader, Progress, SearchInput, Select, Tabs } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { HBar } from "@/components/charts";

const VENDOR_TYPES: Vendor["type"][] = ["OEM", "Service Provider", "Parts Supplier", "Calibration Lab"];
const CONTRACT_TYPES: Contract["type"][] = ["AMC", "Warranty", "Service", "Software"];

function ratingStars(rating: number) {
  const full = Math.floor(rating);
  return `${"★".repeat(full)}${"☆".repeat(5 - full)}`;
}

function VendorModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addVendor, notify, canWrite } = useStore();
  const [name, setName] = useState("");
  const [type, setType] = useState<Vendor["type"]>("OEM");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [responseHours, setResponseHours] = useState(8);
  const [rating, setRating] = useState(4);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!name.trim()) return notify("Enter a vendor name", "warning");
    addVendor({ name: name.trim(), type, contact: contact.trim(), email: email.trim(), phone: phone.trim(), city: city.trim(), responseHours, rating });
    onClose();
    setName(""); setContact(""); setEmail(""); setPhone(""); setCity("");
  };

  return (
    <Modal open={open} onClose={onClose} title="Add vendor" subtitle="OEMs, service providers, parts suppliers, and calibration labs." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="plus" onClick={submit}>Add vendor</Button></>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Vendor name" required className="sm:col-span-2"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Heidelberg Engineering" /></Field>
        <Field label="Vendor type">
          <Select value={type} onChange={(event) => setType(event.target.value as Vendor["type"])}>{VENDOR_TYPES.map((item) => <option key={item}>{item}</option>)}</Select>
        </Field>
        <Field label="City / region"><Input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Franklin, MA" /></Field>
        <Field label="Primary contact"><Input value={contact} onChange={(event) => setContact(event.target.value)} placeholder="Full name" /></Field>
        <Field label="Email"><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="service@vendor.example" /></Field>
        <Field label="Phone"><Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+1 (800) 555-0100" /></Field>
        <Field label="Target response (hours)"><Input type="number" min={1} value={responseHours} onChange={(event) => setResponseHours(Number(event.target.value))} /></Field>
        <Field label="Performance rating (1–5)" className="sm:col-span-2"><Input type="number" min={1} max={5} step={0.1} value={rating} onChange={(event) => setRating(Number(event.target.value))} /></Field>
      </form>
    </Modal>
  );
}

function ContractModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, addContract, notify, canWrite } = useStore();
  const [vendorId, setVendorId] = useState(state.vendors[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<Contract["type"]>("AMC");
  const [start, setStart] = useState(d(0));
  const [end, setEnd] = useState(d(365));
  const [value, setValue] = useState(12000);
  const [coverage, setCoverage] = useState("");
  const [slaHours, setSlaHours] = useState(8);
  const [status, setStatus] = useState<Contract["status"]>("Active");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!title.trim() || !vendorId) return notify("Add a title and select a vendor", "warning");
    addContract({ vendorId, title: title.trim(), type, start, end, value, coverage: coverage.trim() || "Defined in master service agreement", slaHours, status });
    onClose();
    setTitle(""); setCoverage("");
  };

  return (
    <Modal open={open} onClose={onClose} title="Create contract" subtitle="Capture AMC, warranty, service, and software coverage." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="plus" onClick={submit}>Create contract</Button></>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Contract title" required className="sm:col-span-2"><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Heidelberg Spectralis AMC" /></Field>
        <Field label="Vendor" required>
          <Select value={vendorId} onChange={(event) => setVendorId(event.target.value)}>{state.vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}</Select>
        </Field>
        <Field label="Contract type">
          <Select value={type} onChange={(event) => setType(event.target.value as Contract["type"])}>{CONTRACT_TYPES.map((item) => <option key={item}>{item}</option>)}</Select>
        </Field>
        <Field label="Start date"><Input type="date" value={start} onChange={(event) => setStart(event.target.value)} /></Field>
        <Field label="End date"><Input type="date" value={end} onChange={(event) => setEnd(event.target.value)} /></Field>
        <Field label="Annual value (USD)"><Input type="number" min={0} value={value} onChange={(event) => setValue(Number(event.target.value))} /></Field>
        <Field label="Response SLA (hours)"><Input type="number" min={1} value={slaHours} onChange={(event) => setSlaHours(Number(event.target.value))} /></Field>
        <Field label="Status">
          <Select value={status} onChange={(event) => setStatus(event.target.value as Contract["status"])}>{["Active", "Expiring", "Expired"].map((item) => <option key={item}>{item}</option>)}</Select>
        </Field>
        <Field label="Coverage summary" className="sm:col-span-2"><Input value={coverage} onChange={(event) => setCoverage(event.target.value)} placeholder="Parts, labor, PM visits, guaranteed response" /></Field>
      </form>
    </Modal>
  );
}

export default function VendorsPage() {
  const { state, notify, canWrite, updateContract } = useStore();
  const [tab, setTab] = useState("directory");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [contractFilter, setContractFilter] = useState("all");
  const [vendorModal, setVendorModal] = useState(false);
  const [contractModal, setContractModal] = useState(false);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);

  const vendors = useMemo(() => vendorMap(state), [state]);

  const activeContracts = state.contracts.filter((contract) => contract.status === "Active");
  const expiring = state.contracts.filter((contract) => { const days = daysUntil(contract.end); return days >= 0 && days <= 45; });
  const annualValue = state.contracts.filter((contract) => contract.status !== "Expired").reduce((sum, contract) => sum + contract.value, 0);
  const avgResponse = state.vendors.length ? state.vendors.reduce((sum, vendor) => sum + vendor.responseHours, 0) / state.vendors.length : 0;

  const filteredVendors = useMemo(() => {
    const text = query.trim().toLowerCase();
    return state.vendors.filter((vendor) => {
      const matchText = !text || `${vendor.name} ${vendor.contact} ${vendor.city} ${vendor.email}`.toLowerCase().includes(text);
      const matchType = type === "all" || vendor.type === type;
      return matchText && matchType;
    });
  }, [state.vendors, query, type]);

  const filteredContracts = useMemo(() => {
    const text = query.trim().toLowerCase();
    return state.contracts.filter((contract) => {
      const vendor = vendors.get(contract.vendorId);
      const matchText = !text || `${contract.id} ${contract.title} ${contract.coverage} ${vendor?.name ?? ""}`.toLowerCase().includes(text);
      const matchFilter =
        contractFilter === "all" ? true :
        contractFilter === "expiring" ? contract.status === "Expiring" || (daysUntil(contract.end) >= 0 && daysUntil(contract.end) <= 45) :
        contractFilter === "expired" ? contract.status === "Expired" || daysUntil(contract.end) < 0 :
        contract.status === "Active";
      return matchText && matchFilter;
    }).sort((a, b) => new Date(a.end).getTime() - new Date(b.end).getTime());
  }, [state.contracts, query, contractFilter, vendors]);

  const exportCsv = () => {
    downloadCsv("optra-vendors-contracts.csv",
      ["Contract", "Title", "Vendor", "Type", "Start", "End", "Value", "SLA hours", "Coverage", "Status"],
      filteredContracts.map((contract) => {
        const vendor = vendors.get(contract.vendorId);
        return [contract.id, contract.title, vendor?.name ?? "", contract.type, contract.start, contract.end, contract.value, contract.slaHours, contract.coverage, contract.status];
      })
    );
    notify("Vendor and contract register exported", "info");
  };

  const renew = (contract: Contract) => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    const base = new Date(contract.end);
    const next = new Date(base);
    next.setFullYear(next.getFullYear() + 1);
    updateContract(contract.id, { end: next.toISOString().slice(0, 10), status: "Active" });
    notify(`${contract.id} renewed for 12 months`, "success");
  };

  const vendorScorecard = useMemo(() => state.vendors.map((vendor) => {
    const linkedDevices = state.devices.filter((device) => device.vendorId === vendor.id).length;
    const contracts = state.contracts.filter((contract) => contract.vendorId === vendor.id);
    const value = contracts.reduce((sum, contract) => sum + contract.value, 0);
    const responseScore = Math.max(0, Math.min(100, 100 - (vendor.responseHours / 24) * 100 + 25));
    return { vendor, linkedDevices, contracts, value, responseScore };
  }).sort((a, b) => b.value - a.value), [state.vendors, state.devices, state.contracts]);
  const maxVendorValue = Math.max(1, ...vendorScorecard.map((item) => item.value));

  return (
    <div>
      <PageHeader
        eyebrow="Supply network"
        title="Vendors & Contracts"
        description="OEM relationships, AMC coverage, warranty terms, and vendor performance — connected to the assets and work orders they support."
        actions={<><Button variant="secondary" onClick={async ()=>{ try{ await downloadPdf("vendors","vendors-report.pdf"); notify("PDF downloaded","success"); }catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}><Icon name="download" size={14}/> PDF</Button><Button icon="download" onClick={exportCsv}>Export CSV</Button><Button variant="primary" icon="plus" onClick={() => setContractModal(true)} disabled={!canWrite}>New contract</Button></>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Vendors", value: state.vendors.length, hint: `${state.vendors.filter((vendor) => vendor.type === "OEM").length} OEM partners`, icon: "truck" as IconName, cls: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" },
          { label: "Active contracts", value: activeContracts.length, hint: `${money(annualValue, true)} annual coverage`, icon: "fileText" as IconName, cls: "bg-teal-50 text-teal-600 dark:bg-teal-400/10 dark:text-teal-300" },
          { label: "Expiring ≤ 45 days", value: expiring.length, hint: "renew or renegotiate", icon: "clock" as IconName, cls: "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" },
          { label: "Avg. response", value: `${avgResponse.toFixed(1)}h`, hint: "committed vendor SLA", icon: "activity" as IconName, cls: "bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300" }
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
              { id: "directory", label: "Vendor directory", count: state.vendors.length },
              { id: "contracts", label: "Contracts", count: state.contracts.length },
              { id: "performance", label: "Performance" }
            ]}
            value={tab}
            onChange={setTab}
            className="border-b-0"
          />
        </div>

        {tab === "directory" && (
          <div>
            <div className="flex flex-wrap items-center gap-2 border-t border-line bg-raised/40 px-4 py-2.5 sm:px-5">
              <SearchInput value={query} onChange={setQuery} placeholder="Search vendor, contact, city…" className="w-full sm:w-[280px]" />
              <Select value={type} onChange={(event) => setType(event.target.value)} className="w-full sm:w-[170px]">
                <option value="all">All vendor types</option>
                {VENDOR_TYPES.map((item) => <option key={item}>{item}</option>)}
              </Select>
              <span className="ml-auto text-[11px] text-muted">{filteredVendors.length} vendors</span>
              <Button size="sm" icon="plus" onClick={() => setVendorModal(true)} disabled={!canWrite}>Add vendor</Button>
            </div>
            <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredVendors.map((vendor) => {
                const contracts = state.contracts.filter((contract) => contract.vendorId === vendor.id);
                const linkedDevices = state.devices.filter((device) => device.vendorId === vendor.id);
                return (
                  <div key={vendor.id} className="rounded-xl border border-line bg-surface p-4 transition hover:border-brand/30 hover:shadow-card">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-[11px] font-bold text-brand dark:bg-brand-500/10 dark:text-brand-100">{vendor.name.slice(0, 2).toUpperCase()}</span>
                        <div>
                          <div className="text-[13px] font-semibold leading-tight text-ink">{vendor.name}</div>
                          <div className="mt-0.5 text-[10px] text-muted">{vendor.type} · {vendor.city}</div>
                        </div>
                      </div>
                      <Badge tone={vendor.responseHours <= 4 ? "good" : vendor.responseHours <= 12 ? "info" : "warn"}>{vendor.responseHours}h SLA</Badge>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-[11px]">
                      <span className="font-semibold text-amber-500">{ratingStars(vendor.rating)}</span>
                      <span className="text-muted">{vendor.rating.toFixed(1)} / 5</span>
                    </div>

                    <div className="mt-3 space-y-1.5 text-[10.5px] text-muted">
                      <div className="flex items-center gap-2"><Icon name="users" size={12} className="text-muted" /> {vendor.contact || "No contact on file"}</div>
                      <div className="flex items-center gap-2"><Icon name="mail" size={12} className="text-muted" /> <span className="truncate">{vendor.email || "—"}</span></div>
                      <div className="flex items-center gap-2"><Icon name="phone" size={12} className="text-muted" /> {vendor.phone || "—"}</div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-center">
                      <div>
                        <div className="text-[13px] font-semibold tabular text-ink">{linkedDevices.length}</div>
                        <div className="text-[9px] uppercase tracking-wide text-muted">Assets</div>
                      </div>
                      <div>
                        <div className="text-[13px] font-semibold tabular text-ink">{contracts.length}</div>
                        <div className="text-[9px] uppercase tracking-wide text-muted">Contracts</div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <Link href={`/assets?vendor=${vendor.id}`} className="flex-1 rounded-lg border border-line px-2 py-1.5 text-center text-[10px] font-semibold text-ink transition hover:bg-raised">View assets</Link>
                      <Button size="sm" variant="ghost" icon="mail" onClick={() => notify(`Draft message opened for ${vendor.contact || vendor.name}`, "info")}>Contact</Button>
                    </div>
                  </div>
                );
              })}
            </div>
            {filteredVendors.length === 0 && <EmptyState icon="truck" title="No vendors match" description="Try another vendor type or clear the search." action={<Button variant="primary" icon="plus" onClick={() => setVendorModal(true)}>Add vendor</Button>} />}
          </div>
        )}

        {tab === "contracts" && (
          <div>
            <div className="flex flex-wrap items-center gap-2 border-t border-line bg-raised/40 px-4 py-2.5 sm:px-5">
              <SearchInput value={query} onChange={setQuery} placeholder="Search contract, vendor, coverage…" className="w-full sm:w-[280px]" />
              <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
                {[
                  { id: "all", label: "All" },
                  { id: "active", label: "Active" },
                  { id: "expiring", label: "Expiring" },
                  { id: "expired", label: "Expired" }
                ].map((item) => (
                  <button key={item.id} onClick={() => setContractFilter(item.id)} className={cn("rounded-md px-2.5 py-1 text-[10.5px] font-semibold transition", contractFilter === item.id ? "bg-raised text-ink shadow-sm" : "text-muted")}>{item.label}</button>
                ))}
              </div>
              <span className="ml-auto text-[11px] text-muted">{filteredContracts.length} contracts</span>
              <Button size="sm" icon="plus" onClick={() => setContractModal(true)} disabled={!canWrite}>New contract</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left">
                <thead>
                  <tr className="border-b border-line text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-5 py-2.5">Contract</th>
                    <th className="px-3 py-2.5">Vendor</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Term</th>
                    <th className="px-3 py-2.5">Value</th>
                    <th className="px-3 py-2.5">SLA</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContracts.map((contract) => {
                    const vendor = vendors.get(contract.vendorId);
                    return (
                      <tr key={contract.id} className="group border-b border-line/70 last:border-0 hover:bg-raised/50">
                        <td className="px-5 py-3">
                          <button onClick={() => setSelectedContract(contract)} className="text-left text-[12px] font-semibold text-ink hover:text-brand">{contract.title}</button>
                          <div className="text-[9.5px] tabular text-muted">{contract.id}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-[11px] font-medium text-ink">{vendor?.name}</div>
                          <div className="text-[9.5px] text-muted">{vendor?.type}</div>
                        </td>
                        <td className="px-3 py-3"><Badge tone={contract.type === "Warranty" ? "purple" : contract.type === "AMC" ? "info" : "neutral"}>{contract.type}</Badge></td>
                        <td className="px-3 py-3">
                          <div className="text-[10.5px] text-ink">{fmtDate(contract.start)} → {fmtDate(contract.end)}</div>
                          <div className={cn("text-[9.5px]", daysUntil(contract.end) < 0 ? "font-medium text-rose-500" : daysUntil(contract.end) <= 45 ? "font-medium text-amber-600" : "text-muted")}>{dueLabel(contract.end)}</div>
                        </td>
                        <td className="px-3 py-3 text-[11px] font-medium tabular text-ink">{contract.value ? money(contract.value) : "Included"}</td>
                        <td className="px-3 py-3 text-[10.5px] tabular text-muted">{contract.slaHours}h</td>
                        <td className="px-3 py-3"><Badge tone={contract.status === "Active" ? "good" : contract.status === "Expiring" ? "warn" : "danger"} dot>{contract.status}</Badge></td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => setSelectedContract(contract)}>Details</Button>
                            <Button size="sm" variant="secondary" icon="refresh" onClick={() => renew(contract)} disabled={!canWrite}>Renew</Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredContracts.length === 0 && <EmptyState icon="fileText" title="No contracts match" description="Adjust the filters or create a new service agreement." action={<Button variant="primary" icon="plus" onClick={() => setContractModal(true)}>New contract</Button>} />}
            </div>
          </div>
        )}

        {tab === "performance" && (
          <div className="grid grid-cols-1 gap-4 border-t border-line p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="overflow-hidden rounded-xl border border-line">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line bg-raised/50 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th className="px-4 py-2.5">Vendor</th>
                    <th className="px-3 py-2.5">Rating</th>
                    <th className="px-3 py-2.5">Response</th>
                    <th className="px-3 py-2.5">Assets</th>
                    <th className="px-3 py-2.5">Coverage value</th>
                  </tr>
                </thead>
                <tbody>
                  {vendorScorecard.map(({ vendor, linkedDevices, value }) => (
                    <tr key={vendor.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3">
                        <div className="text-[11.5px] font-semibold text-ink">{vendor.name}</div>
                        <div className="text-[9.5px] text-muted">{vendor.type}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-ink tabular">{vendor.rating.toFixed(1)}</span>
                          <span className="text-[10px] text-amber-500">{ratingStars(vendor.rating)}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-[10.5px] text-ink">{vendor.responseHours}h committed</div>
                        <div className="mt-1 w-20"><Progress value={Math.min(100, (vendor.responseHours / 24) * 100)} tone={vendor.responseHours <= 4 ? "good" : vendor.responseHours <= 12 ? "warn" : "danger"} /></div>
                      </td>
                      <td className="px-3 py-3 text-[10.5px] tabular text-muted">{linkedDevices}</td>
                      <td className="px-3 py-3 text-[10.5px] font-medium tabular text-ink">{value ? money(value) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-4">
              <Card>
                <CardHeader title="Coverage by vendor" subtitle="Annual contract value" />
                <div className="space-y-3 px-5 py-4">
                  {vendorScorecard.filter((item) => item.value > 0).slice(0, 7).map((item) => (
                    <HBar key={item.vendor.id} label={item.vendor.name} value={item.value} max={maxVendorValue} color="#0E7C86" />
                  ))}
                </div>
              </Card>
              <Card>
                <CardHeader title="Contract mix" subtitle="Portfolio composition" />
                <div className="space-y-3 px-5 py-4">
                  {CONTRACT_TYPES.map((contractType) => {
                    const count = state.contracts.filter((contract) => contract.type === contractType).length;
                    return (
                      <div key={contractType} className="flex items-center gap-3">
                        <span className="w-20 text-[11px] font-medium text-ink">{contractType}</span>
                        <Progress value={(count / Math.max(1, state.contracts.length)) * 100} tone="info" className="flex-1" />
                        <span className="w-5 text-right text-[10.5px] font-semibold tabular text-muted">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          </div>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {expiring.slice(0, 3).map((contract) => {
          const vendor = vendors.get(contract.vendorId);
          return (
            <Card key={contract.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge tone="warn">Renewal window</Badge>
                  <div className="mt-2 text-[12.5px] font-semibold leading-snug text-ink">{contract.title}</div>
                  <div className="mt-0.5 text-[10.5px] text-muted">{vendor?.name} · {contract.id}</div>
                </div>
                <span className="text-[13px] font-semibold tabular text-amber-600">{Math.max(0, daysUntil(contract.end))}d</span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <span className="text-[10.5px] text-muted">Ends {fmtDate(contract.end)}</span>
                <Button size="sm" variant="secondary" onClick={() => renew(contract)} disabled={!canWrite}>Renew now</Button>
              </div>
            </Card>
          );
        })}
        {expiring.length === 0 && (
          <Card className="p-4 lg:col-span-3">
            <div className="flex items-center gap-3 text-[12px] text-muted"><Icon name="checkCircle" size={16} className="text-emerald-600" /> No contracts expire in the next 45 days.</div>
          </Card>
        )}
      </div>

      <VendorModal open={vendorModal} onClose={() => setVendorModal(false)} />
      <ContractModal open={contractModal} onClose={() => setContractModal(false)} />

      <Drawer open={!!selectedContract} onClose={() => setSelectedContract(null)} title={selectedContract?.title ?? "Contract"} subtitle={selectedContract ? `${selectedContract.id} · ${vendors.get(selectedContract.vendorId)?.name}` : undefined}
        footer={selectedContract && (
          <div className="flex items-center justify-between gap-2">
            <Button icon="mail" onClick={() => notify("Contract summary sent to the vendor", "info")}>Email summary</Button>
            <Button variant="primary" icon="refresh" onClick={() => { renew(selectedContract); setSelectedContract(null); }} disabled={!canWrite}>Renew 12 months</Button>
          </div>
        )}>
        {selectedContract && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Status", value: <Badge tone={selectedContract.status === "Active" ? "good" : selectedContract.status === "Expiring" ? "warn" : "danger"} dot>{selectedContract.status}</Badge> },
                { label: "Type", value: <Badge tone="info">{selectedContract.type}</Badge> },
                { label: "Annual value", value: <span className="text-[12px] font-semibold text-ink">{selectedContract.value ? money(selectedContract.value) : "Included"}</span> },
                { label: "Response SLA", value: <span className="text-[12px] font-semibold text-ink">{selectedContract.slaHours} hours</span> }
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-line bg-raised/40 p-3">
                  <div className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</div>
                  <div className="mt-1.5">{item.value}</div>
                </div>
              ))}
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Coverage</div>
              <p className="rounded-xl border border-line bg-raised/40 p-3 text-[12px] leading-relaxed text-ink">{selectedContract.coverage}</p>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Term</div>
              <div className="flex items-center justify-between rounded-xl border border-line bg-raised/40 p-3 text-[11.5px]">
                <span className="text-ink">{fmtDate(selectedContract.start)}</span>
                <Icon name="arrowRight" size={14} className="text-muted" />
                <span className={cn(daysUntil(selectedContract.end) < 0 ? "font-semibold text-rose-600" : "text-ink")}>{fmtDate(selectedContract.end)}</span>
              </div>
              <div className="mt-2"><Progress value={Math.max(0, Math.min(100, (daysUntil(selectedContract.end) / 365) * 100))} tone={daysUntil(selectedContract.end) < 0 ? "danger" : daysUntil(selectedContract.end) <= 45 ? "warn" : "good"} showLabel /></div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Covered assets</div>
              <div className="space-y-1.5">
                {state.devices.filter((device) => device.contractId === selectedContract.id).map((device) => (
                  <Link key={device.id} href={`/assets/${device.id}`} className="flex items-center gap-2.5 rounded-lg border border-line px-3 py-2 transition hover:bg-raised">
                    <Icon name="monitor" size={14} className="text-muted" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-medium text-ink">{device.name}</div>
                      <div className="text-[9.5px] text-muted">{device.tag} · {device.manufacturer}</div>
                    </div>
                    <Badge tone={device.status === "Operational" ? "good" : device.status === "Fault" ? "danger" : "info"}>{device.status}</Badge>
                  </Link>
                ))}
                {state.devices.filter((device) => device.contractId === selectedContract.id).length === 0 && (
                  <div className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[10.5px] text-muted">No assets linked to this contract yet.</div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[10.5px] leading-relaxed text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/[0.07] dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold"><Icon name="info" size={13} /> Renewal guidance</div>
              Activate renewal 60 days before expiry to avoid a coverage gap. All linked assets inherit the contract SLA for response and parts.
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
