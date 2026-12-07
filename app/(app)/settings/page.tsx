"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import type { Client, Role, Settings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PASSWORD_HINT, passwordProblem } from "@/lib/password-policy";
import { Avatar, Badge, Button, Card, CardHeader, Field, Input, Modal, PageHeader, Progress, Select } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { PasswordModal, UserAdmin } from "@/components/user-admin";

const ROLES: Role[] = ["Admin", "Manager", "Technician", "Viewer"];
const TIMEZONES = ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Europe/London", "UTC"];

const PERMISSIONS: { label: string; admin: boolean; manager: boolean; technician: boolean; viewer: boolean }[] = [
  { label: "View dashboard and reports", admin: true, manager: true, technician: true, viewer: true },
  { label: "View asset and work order records", admin: true, manager: true, technician: true, viewer: true },
  { label: "Create and edit work orders", admin: true, manager: true, technician: true, viewer: false },
  { label: "Complete work orders and sign off", admin: true, manager: true, technician: true, viewer: false },
  { label: "Report and triage faults", admin: true, manager: true, technician: true, viewer: false },
  { label: "Manage spare parts and stock", admin: true, manager: true, technician: true, viewer: false },
  { label: "Manage PM schedules and calibrations", admin: true, manager: true, technician: false, viewer: false },
  { label: "Manage vendors and contracts", admin: true, manager: true, technician: false, viewer: false },
  { label: "Manage team and certifications", admin: true, manager: true, technician: false, viewer: false },
  { label: "Approve compliance and CAPA closure", admin: true, manager: true, technician: false, viewer: false },
  { label: "Change organization settings", admin: true, manager: true, technician: false, viewer: false },
  { label: "Manage users and reset sample data", admin: true, manager: false, technician: false, viewer: false }
];

function Toggle({ checked, onChange, label, detail, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; detail: string; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="text-[12px] font-semibold text-ink">{label}</div>
        <div className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{detail}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition", checked ? "bg-brand" : "bg-line", disabled && "cursor-not-allowed opacity-50")}
      >
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </button>
    </div>
  );
}

function StatRow({ label, value, tone }: { label: string; value: string; tone?: "good" | "warn" }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-[11px]">
      <span className="text-muted">{label}</span>
      <span className={cn("font-semibold tabular", tone === "warn" ? "text-amber-600" : tone === "good" ? "text-emerald-600" : "text-ink")}>{value}</span>
    </div>
  );
}


function ClientLoginModal({ client, onClose }: { client: Client; onClose: () => void }) {
  const { createUser } = useStore();
  const [name, setName] = useState(client.contactName || client.name);
  const [email, setEmail] = useState(client.email);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setError("Enter the full name.");
      return;
    }
    if (!email.trim()) {
      setError("Enter the work email.");
      return;
    }
    const policy = passwordProblem(password);
    if (policy) {
      setError(policy);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setError(null);
    setBusy(true);
    const id = await createUser({
      name: name.trim(),
      email: email.trim(),
      role: "Client",
      password,
      clientId: client.id,
      teamMemberId: null
    });
    setBusy(false);
    if (!id) setError("The account could not be created. Check the name, email and password.");
    if (id) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Create portal login — ${client.name}`}
      subtitle="The client signs in at /login with this email and password and only sees their own equipment and requests."
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" icon="userPlus" onClick={submit} disabled={busy}>
            {busy ? "Creating…" : "Create login"}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name" required>
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Jane Smith" required />
        </Field>
        <Field label="Work email" required>
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="jane@acme.com" required />
        </Field>
        <Field label="Password" hint={PASSWORD_HINT} required>
          <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={12} required />
        </Field>
        <Field label="Confirm password" required>
          <Input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" minLength={12} required />
        </Field>
        {error && <p className="text-[11.5px] font-medium text-danger">{error}</p>}
      </form>
    </Modal>
  );
}

function ClientManager() {
  const { state, currentUser, addClient, updateClient, deleteClient, notify } = useStore();
  const [form, setForm] = useState({ name: "", contactName: "", email: "", phone: "", address: "", notes: "" });
  const [editing, setEditing] = useState<string | null>(null);
  const [passwordUser, setPasswordUser] = useState<{ id: string; name: string } | null>(null);
  const [loginClient, setLoginClient] = useState<Client | null>(null);
  if (currentUser.role !== "Admin") {
    return (
      <div className="rounded-lg border border-line bg-raised/40 px-4 py-3 text-[12px] text-muted">
        Only workspace administrators can create or edit client accounts.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Company name"><Input value={form.name} onChange={(e)=>setForm(f=>({...f,name:e.target.value}))} placeholder="Acme Manufacturing" /></Field>
        <Field label="Contact name"><Input value={form.contactName} onChange={(e)=>setForm(f=>({...f,contactName:e.target.value}))} placeholder="Jane Smith" /></Field>
        <Field label="Email"><Input value={form.email} onChange={(e)=>setForm(f=>({...f,email:e.target.value}))} placeholder="contact@acme.com" /></Field>
        <Field label="Phone"><Input value={form.phone} onChange={(e)=>setForm(f=>({...f,phone:e.target.value}))} placeholder="+1..." /></Field>
        <Field label="Address"><Input value={form.address} onChange={(e)=>setForm(f=>({...f,address:e.target.value}))} placeholder="Address" /></Field>
        <Field label="Notes"><Input value={form.notes} onChange={(e)=>setForm(f=>({...f,notes:e.target.value}))} placeholder="Notes" /></Field>
      </div>
      <div className="flex gap-2">
        <Button variant="primary" onClick={async()=>{
          if(!form.name.trim()){ notify("Company name is required","error"); return; }
          try {
            if(editing){ await updateClient(editing, form); notify("Client updated","success"); }
            else { await addClient(form); notify("Client created","success"); }
            setForm({name:"",contactName:"",email:"",phone:"",address:"",notes:""}); setEditing(null);
          } catch(e:any){ notify(e?.message||"Could not save client","error"); }
        }}>{editing?"Update client":"Add client"}</Button>
        {editing && <Button onClick={()=>{ setEditing(null); setForm({name:"",contactName:"",email:"",phone:"",address:"",notes:""}); }}>Cancel</Button>}
      </div>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="min-w-[900px] w-full text-sm">
          <thead className="bg-raised text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Portal login</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {state.clients.map((c)=> {
              const portalUser = state.users.find((user) => user.role === "Client" && user.clientId === c.id);
              return (
                <tr key={c.id} className="hover:bg-raised">
                  <td className="px-4 py-3 font-medium text-ink">{c.name}</td>
                  <td className="px-4 py-3 text-muted">{c.contactName || "—"}</td>
                  <td className="px-4 py-3 text-muted">{c.email || "—"}</td>
                  <td className="px-4 py-3 text-muted">{c.phone || "—"}</td>
                  <td className="px-4 py-3">
                    {portalUser ? (
                      <div>
                        <div className="text-[11.5px] font-medium text-ink">{portalUser.email}</div>
                        <div className="mt-1"><Badge tone={portalUser.active ? "good" : "neutral"} dot>{portalUser.active ? "Active" : "Disabled"}</Badge></div>
                      </div>
                    ) : (
                      <span className="text-[11.5px] text-muted">No login yet</span>
                    )}
                  </td>
                  <td className="px-4 py-3"><div className="flex flex-wrap gap-x-3 gap-y-1">
                    <button className="text-xs font-medium text-brand hover:underline" onClick={()=>{ setEditing(c.id); setForm({name:c.name,contactName:c.contactName,email:c.email,phone:c.phone,address:c.address,notes:c.notes}); }}>Edit</button>
                    {portalUser ? (
                      <button className="text-xs font-medium text-brand hover:underline" onClick={() => setPasswordUser({ id: portalUser.id, name: portalUser.name })}>Set password</button>
                    ) : (
                      <button className="text-xs font-medium text-brand hover:underline" onClick={() => setLoginClient(c)}>Create login</button>
                    )}
                    <button className="text-xs font-medium text-danger hover:underline" onClick={async()=>{ if(!confirm("Delete this client?")) return; try{ await deleteClient(c.id); notify("Client deleted","success"); } catch(e:any){ notify(e?.message||"Could not delete","error"); } }}>Delete</button>
                  </div></td>
                </tr>
              );
            })}
            {state.clients.length===0 && <tr><td className="px-4 py-8 text-center text-sm text-muted" colSpan={6}>No clients yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] leading-relaxed text-muted">
        Portal logins are separate user accounts. Use <span className="font-semibold text-ink">Create login</span> to give a client access, or <span className="font-semibold text-ink">Set password</span> to reset it. They can also be managed under <span className="font-medium text-ink">Roles &amp; access → User accounts</span>.
      </p>
      {passwordUser && <PasswordModal userId={passwordUser.id} name={passwordUser.name} onClose={() => setPasswordUser(null)} />}
      {loginClient && <ClientLoginModal client={loginClient} onClose={() => setLoginClient(null)} />}
    </div>
  );
}
export default function SettingsPage() {
  const { state, updateSettings, canAdmin, canManage, notify, resetDemo, currentUser, addClient, updateClient, deleteClient } = useStore();
  const [tab, setTab] = useState("general");
  const [clientForm, setClientForm] = useState({ name: "", contactName: "", email: "", phone: "", address: "", notes: "" });
  const [editingClient, setEditingClient] = useState<string | null>(null);
  const settings = state.settings;

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    updateSettings({ [key]: value } as Partial<Settings>);
  };

  const exportBackup = () => {
    if (!canAdmin) return notify("Only administrators can export a full backup", "warning");
    notify("Preparing workspace backup…", "info");
    window.location.assign("/api/admin/backup");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Workspace administration"
        title="Settings"
        description="Organization profile, user access, siteal sites, alert preferences, SLA targets, and server data controls."
        actions={<><Button icon="download" onClick={exportBackup} disabled={!canAdmin}>Export backup</Button><Badge tone="good" dot>Changes save automatically</Badge></>}
      />

      {canManage && (
        <div className={cn("mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3", settings.simpleMode ? "border-brand/30 bg-brand-50/70 dark:border-brand-500/30 dark:bg-brand-500/10" : "border-good/40 bg-good/15 dark:border-good/40 dark:bg-good/15")}>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-ink">
              <span className={cn("h-2 w-2 rounded-full", settings.simpleMode ? "bg-brand" : "bg-good")} />
              Workspace mode: <span className={settings.simpleMode ? "text-brand" : "text-good"}>{settings.simpleMode ? "Simple" : "Full"}</span>
            </div>
            <div className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
              {settings.simpleMode
                ? "Preventive maintenance, fault reports, calibration, inventory, vendors, compliance, audit and reports are hidden from the menu — nothing is deleted."
                : "Every module is visible in the navigation."}
            </div>
          </div>
          <Button variant={settings.simpleMode ? "primary" : "secondary"} onClick={() => set("simpleMode", !settings.simpleMode)}>
            {settings.simpleMode ? "Show all features" : "Use simple mode"}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[220px_1fr]">
        <div className="space-y-4">
          <Card className="p-2">
            <nav className="space-y-0.5">
              {[
                { id: "general", label: "General", icon: "settings" as IconName },
                { id: "profile", label: "Organization", icon: "building" as IconName },
                { id: "notifications", label: "Notifications", icon: "bell" as IconName },
                { id: "automation", label: "Automation & SLA", icon: "zap" as IconName },
                { id: "access", label: "Roles & access", icon: "shield" as IconName },
                { id: "data", label: "Data & backups", icon: "database" as IconName }
              ].map((item) => (
                <button key={item.id} onClick={() => setTab(item.id)} className={cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12px] font-medium transition", tab === item.id ? "bg-brand-50 text-brand dark:bg-brand-500/10 dark:text-brand-100" : "text-muted hover:bg-raised hover:text-ink")}>
                  <Icon name={item.icon} size={15} />
                  <span className="flex-1">{item.label}</span>
                  {tab === item.id && <Icon name="chevronRight" size={12} />}
                </button>
              ))}
            </nav>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-3">
              <Avatar name={currentUser.name} initials={currentUser.initials} size={38} />
              <div className="min-w-0">
                <div className="truncate text-[12px] font-semibold text-ink">{currentUser.name}</div>
                <div className="text-[10px] text-muted">{settings.organization} · {currentUser.role}</div>
              </div>
            </div>
            <div className="mt-3 border-t border-line pt-3">
              <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">Signed in as</div>
              <div className="rounded-lg border border-line bg-raised/50 px-2.5 py-2">
                <div className="truncate text-[11px] font-medium text-ink">{currentUser.email}</div>
                <div className="mt-1 flex items-center gap-1.5">
                  <Badge tone={currentUser.role === "Admin" ? "purple" : currentUser.role === "Manager" ? "info" : "neutral"}>{currentUser.role}</Badge>
                  <span className="text-[9.5px] text-muted">{canAdmin ? "Full access" : canManage ? "Management" : "Standard"}</span>
                </div>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-muted">Roles are assigned by an administrator and enforced by the server on every request.</p>
            </div>
          </Card>

          <Card className="bg-gradient-to-br from-[#08111F] to-[#0E2438] p-4 text-white">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#5FE3E3]"><Icon name="shieldCheck" size={12} /> Production workspace</div>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-[#B9C7D8]">Data is stored in the server-side database with role enforcement, audit hashing, and per-user preferences.</p>
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          {tab === "general" && (
            <>
              <Card>
                <CardHeader
                  title="Workspace mode"
                  subtitle="Choose how much of the maintenance suite is shown in navigation"
                  action={<Badge tone={settings.simpleMode ? "info" : "neutral"}>{settings.simpleMode ? "Simple" : "Full"}</Badge>}
                />
                <div className="px-5 py-2">
                  <Toggle
                    checked={settings.simpleMode}
                    onChange={(value) => set("simpleMode", value)}
                    label="Simple service-ticket mode"
                    detail="Keeps Dashboard, Service Tickets, Work Orders, Assets, Team and Settings in the menu. Preventive maintenance, fault intake, calibration, inventory, vendors, compliance, audit and reports stay fully available but are hidden from navigation until you switch this off."
                  />
                  <div className="rounded-xl border border-line bg-raised/40 px-3 py-2.5 text-[10.5px] leading-relaxed text-muted">
                    Nothing is deleted when simple mode is on. The hidden modules keep all of their data and can be brought back at any time by turning this switch off.
                    {canManage ? " The setting is saved for the whole workspace." : " Ask a manager or administrator to change this setting."}
                  </div>
                </div>
              </Card>

              <Card>
                <CardHeader title="Appearance" subtitle="Theme and density preferences for this workspace" />
                <div className="space-y-5 px-5 py-4">
                  <div>
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Theme</div>
                    <div className="grid grid-cols-2 gap-3 sm:max-w-md">
                      {[
                        { id: "light" as const, label: "Light", detail: "Bright siteal workspace", icon: "sun" as IconName },
                        { id: "dark" as const, label: "Dark", detail: "Low-light reading room", icon: "moon" as IconName }
                      ].map((option) => (
                        <button key={option.id} onClick={() => set("theme", option.id)} className={cn("rounded-xl border p-3 text-left transition", settings.theme === option.id ? "border-brand bg-brand-50/60 dark:border-brand-500/40 dark:bg-brand-500/[0.08]" : "border-line hover:bg-raised/60")}>
                          <div className="flex items-center justify-between">
                            <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", option.id === "light" ? "bg-amber-50 text-amber-600" : "bg-slate-800 text-slate-200")}><Icon name={option.icon} size={15} /></span>
                            {settings.theme === option.id && <Icon name="checkCircle" size={15} className="text-brand" />}
                          </div>
                          <div className="mt-2 text-[11.5px] font-semibold text-ink">{option.label}</div>
                          <div className="text-[10px] text-muted">{option.detail}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-line pt-4">
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Default site scope</div>
                    <Select value={settings.activeSite} onChange={(event) => set("activeSite", event.target.value)} className="w-full sm:max-w-md">
                      <option value="all">All sites</option>
                      {state.sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
                    </Select>
                    <p className="mt-1.5 text-[10px] text-muted">Applies to dashboards, work orders, assets, preventive maintenance, calibration, and reports.</p>
                  </div>

                  <div className="border-t border-line">
                    <Toggle checked={settings.compact} onChange={(value) => set("compact", value)} label="Compact density" detail="Tighten spacing in tables and lists to fit more rows on screen." />
                  </div>

                  <div className="border-t border-line pt-4">
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Default work order view</div>
                    <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5 sm:w-fit">
                      {([{ id: "list", label: "List", icon: "list" as IconName }, { id: "board", label: "Board", icon: "grid" as IconName }]).map((option) => (
                        <button key={option.id} onClick={() => set("defaultWorkOrderView", option.id as "list" | "board")} className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-semibold transition sm:flex-none", settings.defaultWorkOrderView === option.id ? "bg-raised text-ink shadow-sm" : "text-muted")}>
                          <Icon name={option.icon} size={13} /> {option.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[10px] text-muted">The board view groups work orders by status for daily huddles.</p>
                  </div>
                </div>
              </Card>

              <Card>
                <CardHeader title="Regional formats" subtitle="Used across dates, exports, and reports" />
                <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-2">
                  <Field label="Timezone">
                    <Select value={settings.timezone} onChange={(event) => set("timezone", event.target.value)}>
                      {TIMEZONES.map((zone) => <option key={zone} value={zone}>{zone.replace("_", " ")}</option>)}
                    </Select>
                  </Field>
                  <Field label="Currency">
                    <Select value={settings.currency} onChange={(event) => set("currency", event.target.value)}>
                      <option value="USD">USD — US dollar</option>
                      <option value="CAD">CAD — Canadian dollar</option>
                      <option value="GBP">GBP — British pound</option>
                      <option value="EUR">EUR — Euro</option>
                    </Select>
                  </Field>
                </div>
              </Card>
            </>
          )}

          {tab === "profile" && (
            <>
              <Card>
                <CardHeader title="Organization profile" subtitle="Shown on exported reports and audit manifests" action={<Badge tone="info">{settings.organization}</Badge>} />
                <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-2">
                  <Field label="Organization name" className="sm:col-span-2"><Input value={settings.organization} onChange={(event) => set("organization", event.target.value)} /></Field>
                  <Field label="Primary contact"><Input value={settings.contactName} onChange={(event) => set("contactName", event.target.value)} /></Field>
                  <Field label="Contact email"><Input type="email" value={settings.contactEmail} onChange={(event) => set("contactEmail", event.target.value)} /></Field>
                  <Field label="Contact phone" className="sm:col-span-2"><Input value={settings.contactPhone} onChange={(event) => set("contactPhone", event.target.value)} /></Field>
                </div>
              </Card>

              <Card>
                <CardHeader title="Siteal sites" subtitle="Inventory locations and service coverage" action={<Badge tone="neutral">{state.sites.length} sites</Badge>} />
                <div className="divide-y divide-line/70">
                  {state.sites.map((site) => {
                    const devices = state.devices.filter((device) => device.siteId === site.id);
                    const openOrders = state.workOrders.filter((wo) => devices.some((device) => device.id === wo.deviceId) && wo.status !== "Completed" && wo.status !== "Cancelled");
                    return (
                      <div key={site.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand dark:bg-brand-500/10 dark:text-brand-100"><Icon name="building" size={16} /></span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] font-semibold text-ink">{site.name}</div>
                          <div className="text-[10px] text-muted">{site.address}</div>
                        </div>
                        <Badge tone="neutral">{site.kind}</Badge>
                        <div className="flex items-center gap-4 text-center">
                          <div>
                            <div className="text-[12px] font-semibold tabular text-ink">{devices.length}</div>
                            <div className="text-[9px] uppercase tracking-wide text-muted">Assets</div>
                          </div>
                          <div>
                            <div className={cn("text-[12px] font-semibold tabular", openOrders.length > 3 ? "text-amber-600" : "text-ink")}>{openOrders.length}</div>
                            <div className="text-[9px] uppercase tracking-wide text-muted">Open</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card>
                <CardHeader title="Workspace summary" subtitle="Data currently in this browser" />
                <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-4">
                  {[
                    { label: "Devices", value: state.devices.length },
                    { label: "Work orders", value: state.workOrders.length },
                    { label: "Team", value: state.team.length },
                    { label: "Audit events", value: state.audit.length }
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-line p-3">
                      <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</div>
                      <div className="mt-1 text-[18px] font-semibold tabular text-ink">{item.value}</div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}

          {tab === "notifications" && (
            <>
              <Card>
                <CardHeader title="Alert channels" subtitle="Which events raise an in-app notification" action={<Badge tone="good">In-app</Badge>} />
                <div className="divide-y divide-line/70 px-5">
                  <Toggle checked={settings.notifyCritical} onChange={(value) => set("notifyCritical", value)} label="Critical work orders and SLA breaches" detail="Notify immediately when a critical job is raised or a response target is missed." />
                  <Toggle checked={settings.notifyPm} onChange={(value) => set("notifyPm", value)} label="Preventive maintenance due and overdue" detail="Surface PM schedules inside their lead window and escalate when overdue." />
                  <Toggle checked={settings.notifyStock} onChange={(value) => set("notifyStock", value)} label="Low stock and reorder points" detail="Alert when on-hand quantity falls below the minimum for any part." />
                  <Toggle checked={settings.notifyContracts} onChange={(value) => set("notifyContracts", value)} label="Contract and warranty expiry" detail="Warn 60 days before AMC, warranty, and calibration coverage ends." />
                  <Toggle checked={settings.weeklyDigest} onChange={(value) => set("weeklyDigest", value)} label="Weekly operations digest" detail="Monday summary of completed work, compliance, spend, and open risk." />
                </div>
              </Card>

              <Card>
                <CardHeader title="Escalation path" subtitle="Who is notified when an alert is not acknowledged" />
                <div className="space-y-3 px-5 py-4">
                  {[
                    { step: "1", role: "Assigned technician", window: "0 min", tone: "info" as const },
                    { step: "2", role: "Maintenance manager", window: "30 min", tone: "warn" as const },
                    { step: "3", role: "Director of siteal engineering", window: "2 hours", tone: "danger" as const }
                  ].map((item) => (
                    <div key={item.step} className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-raised text-[10px] font-bold text-muted">{item.step}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] font-medium text-ink">{item.role}</div>
                        <div className="text-[9.5px] text-muted">Escalate after {item.window} without acknowledgement</div>
                      </div>
                      <Badge tone={item.tone}>{item.window}</Badge>
                    </div>
                  ))}
                </div>
                <div className="border-t border-line px-5 py-3 text-[10px] leading-relaxed text-muted">Escalations apply to critical faults and SLA-breached work orders only. Routine PM reminders follow the weekly digest.</div>
              </Card>
            </>
          )}

          {tab === "automation" && (
            <>
              <Card>
                <CardHeader title="Workflow rules" subtitle="Automation applied to new and updated records" />
                <div className="divide-y divide-line/70 px-5">
                  <Toggle checked={settings.autoAssign} onChange={(value) => set("autoAssign", value)} label="Auto-assign critical faults" detail="Route new critical reports to the next available technician with matching specialty." />
                  <Toggle checked={settings.requireSignoff} onChange={(value) => set("requireSignoff", value)} label="Require electronic sign-off to complete" detail="Block work order closure until a named site lead or maintenance lead signs." />
                </div>
              </Card>

              <Card>
                <CardHeader title="SLA response targets" subtitle="Hours allowed before a work order is considered breached" />
                <div className="grid grid-cols-2 gap-4 px-5 py-4 sm:grid-cols-4">
                  {[
                    { key: "slaCritical" as const, label: "Critical", tone: "danger" as const },
                    { key: "slaHigh" as const, label: "High", tone: "warn" as const },
                    { key: "slaMedium" as const, label: "Medium", tone: "info" as const },
                    { key: "slaLow" as const, label: "Low", tone: "neutral" as const }
                  ].map((item) => (
                    <div key={item.key} className="rounded-xl border border-line p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</span>
                        <Badge tone={item.tone}>{settings[item.key]}h</Badge>
                      </div>
                      <Input type="number" min={1} value={settings[item.key]} onChange={(event) => set(item.key, Number(event.target.value))} className="mt-2 w-full" />
                    </div>
                  ))}
                </div>
                <div className="border-t border-line px-5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-muted">
                    <span>Response clock starts when a work order is created. Downtime pauses the clock while awaiting vendor parts.</span>
                    <Button size="sm" variant="secondary" onClick={() => { set("slaCritical", 4); set("slaHigh", 8); set("slaMedium", 48); set("slaLow", 72); notify("SLA targets restored to defaults", "info"); }}>Restore defaults</Button>
                  </div>
                </div>
              </Card>

              <Card>
                <CardHeader title="Automation coverage" subtitle="Rules active in this workspace" />
                <div className="space-y-3 px-5 py-4">
                  {[
                    { label: "Fault triage routing", active: settings.autoAssign ? 100 : 0 },
                    { label: "PM generation from schedules", active: 100 },
                    { label: "Low-stock reorder alerts", active: settings.notifyStock ? 100 : 0 },
                    { label: "Contract expiry warnings", active: settings.notifyContracts ? 100 : 0 },
                    { label: "SLA escalation", active: 100 }
                  ].map((rule) => (
                    <div key={rule.label}>
                      <div className="mb-1 flex items-center justify-between text-[10.5px]"><span className="font-medium text-ink">{rule.label}</span><span className="font-semibold tabular text-muted">{rule.active > 0 ? "Active" : "Off"}</span></div>
                      <Progress value={rule.active} tone={rule.active > 0 ? "good" : "neutral"} />
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}

          {tab === "access" && (
            <>
              <Card>
                <CardHeader title="Role model" subtitle="Five server-enforced roles control write and administration access" action={<Badge tone="purple">{currentUser.role} active</Badge>} />
                <div className="grid grid-cols-1 gap-3 px-5 py-4 sm:grid-cols-2 lg:grid-cols-5">
                  {[
                    { role: "Admin" as Role, detail: "Full control including users, settings, and data operations.", icon: "shieldCheck" as IconName },
                    { role: "Manager" as Role, detail: "Manage records, teams, vendors, compliance, and settings.", icon: "shield" as IconName },
                    { role: "Technician" as Role, detail: "Execute work orders, faults, calibrations, and stock moves.", icon: "wrench" as IconName },
                    { role: "Viewer" as Role, detail: "Read-only access to dashboards, reports, and records.", icon: "eye" as IconName },
                    { role: "Client" as Role, detail: "Read-only customer portal scoped to their own equipment.", icon: "users" as IconName }
                  ].map((item) => (
                    <div key={item.role} className={cn("rounded-xl border p-3 text-left transition", currentUser.role === item.role ? "border-brand bg-brand-50/50 dark:border-brand-500/40 dark:bg-brand-500/[0.08]" : "border-line")}>
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-raised text-muted"><Icon name={item.icon} size={15} /></span>
                      <div className="mt-2 flex items-center justify-between text-[11.5px] font-semibold text-ink">{item.role}{currentUser.role === item.role && <Icon name="checkCircle" size={13} className="text-brand" />}</div>
                      <div className="mt-0.5 text-[9.5px] leading-relaxed text-muted">{item.detail}</div>
                    </div>
                  ))}
                </div>
              </Card>

              
      <Card>
        <CardHeader title="Client accounts" subtitle="Companies that can sign in to the read-only portal. Create a login to give a client access, then set or reset its password here." />
        <div className="p-5 space-y-4">
          <ClientManager />
        </div>
      </Card>
<UserAdmin />

              <Card>
                <CardHeader title="Permission matrix" subtitle="Effective access by role" />
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left">
                    <thead>
                      <tr className="border-b border-line bg-raised/40 text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
                        <th className="px-5 py-2.5">Capability</th>
                        {ROLES.map((role) => <th key={role} className="px-3 py-2.5 text-center">{role}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {PERMISSIONS.map((permission) => (
                        <tr key={permission.label} className="border-b border-line/70 last:border-0">
                          <td className="px-5 py-2.5 text-[11px] text-ink">{permission.label}</td>
                          {[permission.admin, permission.manager, permission.technician, permission.viewer].map((allowed, index) => (
                            <td key={ROLES[index]} className="px-3 py-2.5 text-center">
                              {allowed ? (
                                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"><Icon name="check" size={10} /></span>
                              ) : (
                                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-raised text-muted/50"><Icon name="x" size={10} /></span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}

          {tab === "data" && (
            <>
              <Card>
                <CardHeader title="Persistence" subtitle="Server-side storage and integrity controls" action={<Badge tone="good" dot>Production</Badge>} />
                <div className="divide-y divide-line/70 px-5">
                  <StatRow label="Storage engine" value="SQLite (WAL mode)" />
                  <StatRow label="Access control" value="Session + server RBAC" />
                  <StatRow label="Audit integrity" value="SHA-256 hash chain" tone="good" />
                  <StatRow label="Password hashing" value="scrypt (N=16384)" tone="good" />
                  <StatRow label="Per-user preferences" value="Theme, site, density" tone="good" />
                  <StatRow label="Automatic migrations" value="Applied on boot" tone="good" />
                </div>
                <div className="border-t border-line px-5 py-3 text-[10.5px] leading-relaxed text-muted">
                  Operational data is shared by the whole workspace and can only be changed by authorized roles. Every mutation is written to the audit chain with the acting user.
                </div>
              </Card>

              <Card>
                <CardHeader title="Data operations" subtitle="Export a full snapshot or restore the sample operational dataset" />
                <div className="grid grid-cols-1 gap-3 px-5 py-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-line p-4">
                    <div className="flex items-center gap-2 text-[11.5px] font-semibold text-ink"><Icon name="download" size={14} /> Export workspace</div>
                    <p className="mt-1 text-[10px] leading-relaxed text-muted">Download a JSON snapshot of every operational record and audit event. Password hashes are excluded.</p>
                    <Button size="sm" variant="secondary" icon="download" onClick={exportBackup} className="mt-3">Download JSON</Button>
                  </div>
                  <div className={cn("rounded-xl border p-4", canAdmin ? "border-rose-200 dark:border-rose-400/20" : "border-line opacity-60")}>
                    <div className="flex items-center gap-2 text-[11.5px] font-semibold text-ink"><Icon name="refresh" size={14} /> Restore sample dataset</div>
                    <p className="mt-1 text-[10px] leading-relaxed text-muted">Replace operational records with the sample dataset while keeping user accounts and preferences. This cannot be undone.</p>
                    <Button size="sm" variant="danger" icon="refresh" disabled={!canAdmin} onClick={() => { void resetDemo(); }} className="mt-3">Restore sample data</Button>
                  </div>
                </div>
              </Card>

              <Card>
                <CardHeader title="Record counts" subtitle="Rows in the current dataset" />
                <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-4">
                  {[
                    { label: "Devices", value: state.devices.length },
                    { label: "Work orders", value: state.workOrders.length },
                    { label: "PM schedules", value: state.pms.length },
                    { label: "Calibrations", value: state.calibrations.length },
                    { label: "Parts", value: state.parts.length },
                    { label: "Vendors", value: state.vendors.length },
                    { label: "Contracts", value: state.contracts.length },
                    { label: "Compliance docs", value: state.compliance.length },
                    { label: "Fault reports", value: state.tickets.length },
                    { label: "Team members", value: state.team.length },
                    { label: "Audit events", value: state.audit.length },
                    { label: "Notifications", value: state.notifications.length }
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-line p-3">
                      <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">{item.label}</div>
                      <div className="mt-1 text-[16px] font-semibold tabular text-ink">{item.value}</div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
