"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { vendorMap } from "@/lib/selectors";
import type { Part } from "@/lib/types";
import { cn, downloadCsv, money , downloadPdf } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Select } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { HBar } from "@/components/charts";

const CATEGORIES = ["Mechanical", "Compressor", "Pump", "HVAC", "Electrical", "Conveyor", "Robotics", "Instrumentation", "Boiler", "Consumable", "Preventive", "Calibration", "Tools"];

function PartModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, addPart, notify, canWrite } = useStore();
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [stock, setStock] = useState(0);
  const [min, setMin] = useState(1);
  const [reorderQty, setReorderQty] = useState(1);
  const [unitCost, setUnitCost] = useState(0);
  const [location, setLocation] = useState("");
  const [supplierId, setSupplierId] = useState(state.vendors[0]?.id ?? "");
  const [unit, setUnit] = useState("ea");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return notify("Your role is read-only", "warning");
    if (!name.trim() || !sku.trim()) return notify("Add a part name and SKU", "warning");
    addPart({ name: name.trim(), sku: sku.trim().toUpperCase(), category, stock, min, reorderQty, unitCost, location: location.trim() || "Central Store", supplierId, unit });
    onClose();
    setName(""); setSku(""); setStock(0); setMin(1); setReorderQty(1); setUnitCost(0); setLocation("");
  };

  return (
    <Modal open={open} onClose={onClose} title="Add spare part" subtitle="Stock items are linked to suppliers, reorder points, and asset work orders." size="lg"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="plus" onClick={submit}>Add part</Button></>}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Part name" required className="sm:col-span-2"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Compressor valve rebuild kit" /></Field>
        <Field label="SKU" required><Input value={sku} onChange={(event) => setSku(event.target.value)} placeholder="ATL-CMP-VLV-02" /></Field>
        <Field label="Category"><Select value={category} onChange={(event) => setCategory(event.target.value)}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</Select></Field>
        <Field label="On hand"><Input type="number" min={0} value={stock} onChange={(event) => setStock(Number(event.target.value))} /></Field>
        <Field label="Reorder point"><Input type="number" min={0} value={min} onChange={(event) => setMin(Number(event.target.value))} /></Field>
        <Field label="Reorder quantity"><Input type="number" min={1} value={reorderQty} onChange={(event) => setReorderQty(Number(event.target.value))} /></Field>
        <Field label="Unit cost (USD)"><Input type="number" min={0} value={unitCost} onChange={(event) => setUnitCost(Number(event.target.value))} /></Field>
        <Field label="Storage location"><Input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Central Store · A-12" /></Field>
        <Field label="Unit of measure"><Input value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="ea / box / kit" /></Field>
        <Field label="Preferred supplier" className="sm:col-span-2">
          <Select value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>{state.vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}</Select>
        </Field>
      </form>
    </Modal>
  );
}

export default function InventoryPage() {
  const { state, adjustStock, receiveStock, notify, canWrite } = useStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [supplier, setSupplier] = useState("all");
  const [filter, setFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);

  const vendors = useMemo(() => vendorMap(state), [state]);

  const lowStock = state.parts.filter((part) => part.stock < part.min);
  const outOfStock = state.parts.filter((part) => part.stock === 0);
  const value = state.parts.reduce((sum, part) => sum + part.stock * part.unitCost, 0);
  const categories = useMemo(() => [...new Set(state.parts.map((part) => part.category))].sort(), [state.parts]);
  const suppliers = useMemo(() => state.vendors.filter((vendor) => vendor.type === "Parts Supplier" || vendor.type === "OEM" || vendor.type === "Calibration Lab"), [state.vendors]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    return state.parts.filter((part) => {
      const matchText = !text || `${part.name} ${part.sku} ${part.location} ${part.category}`.toLowerCase().includes(text);
      const matchCategory = category === "all" || part.category === category;
      const matchSupplier = supplier === "all" || part.supplierId === supplier;
      const matchFilter =
        filter === "all" ? true :
        filter === "low" ? part.stock < part.min :
        filter === "out" ? part.stock === 0 :
        part.stock >= part.min;
      return matchText && matchCategory && matchSupplier && matchFilter;
    }).sort((a, b) => (a.stock < a.min ? 0 : 1) - (b.stock < b.min ? 0 : 1) || a.name.localeCompare(b.name));
  }, [state.parts, query, category, supplier, filter]);

  const exportCsv = () => {
    downloadCsv("optra-inventory.csv",
      ["SKU", "Name", "Category", "On hand", "Reorder point", "Reorder qty", "Unit", "Unit cost", "Stock value", "Location", "Supplier"],
      filtered.map((part) => [part.sku, part.name, part.category, part.stock, part.min, part.reorderQty, part.unit, part.unitCost, part.stock * part.unitCost, part.location, vendors.get(part.supplierId)?.name ?? ""])
    );
    notify("Inventory export downloaded", "info");
  };

  const reorderAll = () => {
    if (!canWrite) return notify("Your role is read-only", "warning");
    lowStock.forEach((part) => receiveStock(part.id));
    notify(`${lowStock.length} purchase orders received`, "success");
  };

  const stockTone = (part: Part) => part.stock === 0 ? "danger" : part.stock < part.min ? "warn" : "good";
  const topValue = [...state.parts].sort((a, b) => b.stock * b.unitCost - a.stock * a.unitCost).slice(0, 5);
  const maxValue = Math.max(1, ...topValue.map((part) => part.stock * part.unitCost));

  return (
    <div>
      <PageHeader
        eyebrow="Supply chain"
        title="Spare Parts & Inventory"
        description="Stock levels, reorder points, supplier lead times, and parts consumption linked directly to maintenance work orders."
        actions={<><Button variant="secondary" onClick={async ()=>{ try{ await downloadPdf("inventory","inventory-report.pdf"); notify("PDF downloaded","success"); }catch(e:any){ notify(e?.message||"Could not generate PDF","error"); } }}><Icon name="download" size={14}/> PDF</Button><Button icon="download" onClick={exportCsv}>Export CSV</Button><Button variant="primary" icon="plus" onClick={() => setModalOpen(true)} disabled={!canWrite}>Add part</Button></>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Inventory value", value: money(value, true), hint: `${state.parts.length} SKUs on hand`, icon: "database" as IconName, cls: "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300" },
          { label: "Below reorder point", value: lowStock.length, hint: "replenishment required", icon: "alert" as IconName, cls: "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300" },
          { label: "Out of stock", value: outOfStock.length, hint: "can block repairs", icon: "xCircle" as IconName, cls: "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300" },
          { label: "Healthy stock", value: state.parts.length - lowStock.length, hint: "at or above minimum", icon: "box" as IconName, cls: "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300" }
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

      {lowStock.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 dark:border-amber-400/20 dark:bg-amber-400/[0.07]">
          <Icon name="alert" size={17} className="text-amber-600 dark:text-amber-400" />
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-ink">{lowStock.length} part{lowStock.length === 1 ? "" : "s"} at or below reorder point</div>
            <div className="text-[10.5px] text-muted">{outOfStock.length} out of stock · {lowStock.map((part) => part.sku).slice(0, 3).join(", ")}{lowStock.length > 3 ? "…" : ""}</div>
          </div>
          <Button size="sm" variant="primary" icon="truck" onClick={reorderAll} disabled={!canWrite}>Receive all POs</Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
        <Card>
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
            <SearchInput value={query} onChange={setQuery} placeholder="Search part, SKU, location…" className="w-full sm:w-[250px]" />
            <Select value={category} onChange={(event) => setCategory(event.target.value)} className="w-full sm:w-[138px]">
              <option value="all">All categories</option>
              {categories.map((item) => <option key={item}>{item}</option>)}
            </Select>
            <Select value={supplier} onChange={(event) => setSupplier(event.target.value)} className="w-full sm:w-[160px]">
              <option value="all">All suppliers</option>
              {suppliers.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
            </Select>
            <div className="ml-auto flex items-center gap-1 rounded-lg border border-line bg-raised p-0.5">
              {[
                { id: "all", label: "All" },
                { id: "low", label: "Low" },
                { id: "out", label: "Out" }
              ].map((item) => (
                <button key={item.id} onClick={() => setFilter(item.id)} className={cn("rounded-md px-2.5 py-1 text-[10.5px] font-semibold transition", filter === item.id ? "bg-surface text-ink shadow-sm" : "text-muted")}>{item.label}</button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="border-b border-line text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                  <th className="px-5 py-2.5">Part</th>
                  <th className="px-3 py-2.5">Location</th>
                  <th className="px-3 py-2.5">Supplier</th>
                  <th className="px-3 py-2.5">On hand</th>
                  <th className="px-3 py-2.5">Unit cost</th>
                  <th className="px-3 py-2.5">Value</th>
                  <th className="px-5 py-2.5 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((part) => {
                  const tone = stockTone(part);
                  return (
                    <tr key={part.id} className="group border-b border-line/70 last:border-0 hover:bg-raised/50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg",
                            tone === "good" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300",
                            tone === "warn" && "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300",
                            tone === "danger" && "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300"
                          )}><Icon name="box" size={15} /></span>
                          <div>
                            <div className="text-[12px] font-semibold text-ink">{part.name}</div>
                            <div className="text-[9.5px] font-mono text-muted">{part.sku} · {part.category}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[10.5px] text-muted">{part.location}</td>
                      <td className="px-3 py-3 text-[10.5px] text-muted">{vendors.get(part.supplierId)?.name ?? "—"}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span className={cn("text-[13px] font-semibold tabular", tone === "danger" ? "text-rose-600 dark:text-rose-400" : tone === "warn" ? "text-amber-600 dark:text-amber-400" : "text-ink")}>{part.stock}</span>
                          <span className="text-[9.5px] text-muted">{part.unit} · min {part.min}</span>
                        </div>
                        <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-line">
                          <div className={cn("h-full rounded-full", tone === "good" ? "bg-emerald-500" : tone === "warn" ? "bg-amber-500" : "bg-rose-500")} style={{ width: `${Math.min(100, (part.stock / Math.max(1, part.min * 2)) * 100)}%` }} />
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[11px] tabular text-ink">{money(part.unitCost)}</td>
                      <td className="px-3 py-3 text-[11px] font-medium tabular text-ink">{money(part.stock * part.unitCost)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => adjustStock(part.id, -1)} disabled={!canWrite || part.stock === 0} aria-label={`Remove one ${part.name}`} className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-muted transition hover:bg-raised hover:text-ink disabled:opacity-40">−</button>
                          <button onClick={() => adjustStock(part.id, 1)} disabled={!canWrite} aria-label={`Add one ${part.name}`} className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-muted transition hover:bg-raised hover:text-ink disabled:opacity-40">+</button>
                          <Button size="sm" variant="secondary" className="ml-1" onClick={() => receiveStock(part.id)} disabled={!canWrite || part.stock >= part.min}>Receive</Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && <EmptyState icon="box" title="No parts match" description="Clear the filters or add a new spare part to inventory." action={<Button variant="primary" icon="plus" onClick={() => setModalOpen(true)}>Add part</Button>} />}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-raised/40 px-5 py-2.5 text-[10.5px] text-muted">
            <span>{filtered.length} of {state.parts.length} SKUs · {money(filtered.reduce((sum, part) => sum + part.stock * part.unitCost, 0))} on-hand value</span>
            <span>Stock counts sync with parts consumed on work orders</span>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Reorder queue" subtitle={`${lowStock.length} items need attention`} action={lowStock.length > 0 ? <Badge tone="warn">Action</Badge> : <Badge tone="good">Clear</Badge>} />
            <div className="divide-y divide-line/70">
              {lowStock.slice(0, 6).map((part) => (
                <div key={part.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[11.5px] font-semibold text-ink">{part.name}</div>
                      <div className="text-[9.5px] text-muted">{part.sku} · order {part.reorderQty} {part.unit}</div>
                    </div>
                    <span className={cn("shrink-0 text-[11px] font-semibold tabular", part.stock === 0 ? "text-rose-600" : "text-amber-600")}>{part.stock}/{part.min}</span>
                  </div>
                  <button onClick={() => receiveStock(part.id)} disabled={!canWrite} className="mt-1.5 text-[10px] font-semibold text-brand hover:underline disabled:opacity-50">Receive PO · {money(part.reorderQty * part.unitCost)}</button>
                </div>
              ))}
              {lowStock.length === 0 && <div className="px-5 py-10 text-center text-[11px] text-muted">Every part is above its reorder point.</div>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Highest stock value" subtitle="Working capital by part" />
            <div className="space-y-3 px-5 py-4">
              {topValue.map((part) => (
                <HBar key={part.id} label={part.name} value={part.stock * part.unitCost} max={maxValue} color="#2D6BFF" suffix="" />
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Supplier performance" subtitle="Average response by category" />
            <div className="divide-y divide-line/70">
              {state.vendors.slice(0, 4).map((vendor) => (
                <div key={vendor.id} className="flex items-center gap-2.5 px-5 py-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-raised text-[9px] font-bold text-muted">{vendor.name.slice(0, 2).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-medium text-ink">{vendor.name}</div>
                    <div className="text-[9.5px] text-muted">{vendor.type} · {vendor.responseHours}h response</div>
                  </div>
                  <span className="flex items-center gap-0.5 text-[10.5px] font-semibold text-amber-600">★ {vendor.rating.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <PartModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
