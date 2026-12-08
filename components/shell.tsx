"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { deviceMap, isOpen, isOverduePm } from "@/lib/selectors";
import { cn, relativeTime } from "@/lib/utils";
import { Icon, LogoMark, type IconName } from "./icons";
import { Avatar, Badge, Drawer, Kbd, Toast, type Tone } from "./ui";

type NavItem = { label: string; href: string; icon: IconName; badge?: number; exact?: boolean; admin?: boolean };

const pageTitles: Record<string, string> = {
  "": "Dashboard",
  "work-orders": "Work Orders",
  tickets: "Service Tickets",
  assets: "Asset Registry",
  preventive: "Preventive Maintenance",
  faults: "Fault Reports",
  calibration: "Calibration",
  inventory: "Spare Parts",
  vendors: "Vendors & Contracts",
  team: "Team & Skills",
  compliance: "Compliance",
  audit: "Audit Trail",
  reports: "Reports & Analytics",
  settings: "Settings",
  login: "Sign in"
};

const searchPages = [
  { name: "Dashboard", href: "/", icon: "grid" as IconName, hint: "Overview and KPIs" },
  { name: "Service Tickets", href: "/tickets", icon: "inbox" as IconName, hint: "Client requests, triage and replies" },
  { name: "Work Orders", href: "/work-orders", icon: "wrench" as IconName, hint: "Corrective and preventive jobs" },
  { name: "Preventive Maintenance", href: "/preventive", icon: "calendar" as IconName, hint: "PM schedules and compliance" },
  { name: "Fault Reports", href: "/faults", icon: "alert" as IconName, hint: "Service fault intake" },
  { name: "Asset Registry", href: "/assets", icon: "monitor" as IconName, hint: "Devices, warranties and lifecycle" },
  { name: "Calibration", href: "/calibration", icon: "target" as IconName, hint: "Certificates and traceability" },
  { name: "Spare Parts", href: "/inventory", icon: "box" as IconName, hint: "Stock, reorder points and POs" },
  { name: "Vendors & Contracts", href: "/vendors", icon: "truck" as IconName, hint: "OEMs, AMC and SLAs" },
  { name: "Team & Skills", href: "/team", icon: "users" as IconName, hint: "Technicians and certifications" },
  { name: "Compliance", href: "/compliance", icon: "shield" as IconName, hint: "Regulatory, CAPA and recalls" },
  { name: "Audit Trail", href: "/audit", icon: "history" as IconName, hint: "Every change, signed and stamped" },
  { name: "Reports & Analytics", href: "/reports", icon: "chart" as IconName, hint: "MTTR, uptime and spend" },
  { name: "Settings", href: "/settings", icon: "settings" as IconName, hint: "Roles, sites and alerts" }
];

const SIMPLE_MODE_HIDDEN = new Set([
  "/preventive",
  "/faults",
  "/calibration",
  "/inventory",
  "/vendors",
  "/compliance",
  "/audit",
  "/reports"
]);

function NavLink({ item, active, onNavigate, badge }: { item: NavItem; active: boolean; onNavigate?: () => void; badge?: number }) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[12.5px] font-medium transition",
        active ? "bg-white/[0.09] text-white" : "text-[#93A1B7] hover:bg-white/[0.05] hover:text-white"
      )}
    >
      {active && <span className="absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-r-full bg-[#3ED6D6]" />}
      <Icon name={item.icon} size={16} className={active ? "text-[#5FE3E3]" : "text-[#7D8CA4] group-hover:text-[#A9B7CB]"} />
      <span className="flex-1 truncate">{item.label}</span>
      {(badge ?? item.badge) ? (
        <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums", active ? "bg-[#3ED6D6]/20 text-[#7FF0ED]" : "bg-white/[0.07] text-[#9DAABF]")}>
          {badge ?? item.badge}
        </span>
      ) : null}
    </Link>
  );
}

function SidebarContent({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const { state, currentUser, canAdmin, canManage } = useStore();
  const simpleMode = state.settings.simpleMode;
  const openCount = state.workOrders.filter(isOpen).length;
  const ticketCount = state.tickets.filter((ticket) => ticket.status === "New" || ticket.status === "Acknowledged").length;
  const overdueCount = state.pms.filter(isOverduePm).length;
  const lowStock = state.parts.filter((part) => part.stock < part.min).length;
  const expiring = state.compliance.filter((doc) => doc.status === "Expiring" || doc.status === "Expired").length;

  const isActive = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  const groups: { label: string; items: NavItem[] }[] = [
    {
      label: "Workspace",
      items: [
        { label: "Dashboard", href: "/", icon: "grid", exact: true },
        { label: "Service Tickets", href: "/tickets", icon: "inbox", badge: ticketCount || undefined },
        { label: "Work Orders", href: "/work-orders", icon: "wrench", badge: openCount },
        ...(simpleMode
          ? []
          : ([
              { label: "Preventive Maintenance", href: "/preventive", icon: "calendar", badge: overdueCount || undefined },
              { label: "Fault Reports", href: "/faults", icon: "alert" }
            ] satisfies NavItem[])),
        { label: "Assets", href: "/assets", icon: "monitor" }
      ]
    },
    {
      label: "Resources",
      items: [
        ...(simpleMode
          ? []
          : ([
              { label: "Spare Parts", href: "/inventory", icon: "box", badge: lowStock || undefined },
              { label: "Vendors & Contracts", href: "/vendors", icon: "truck" }
            ] satisfies NavItem[])),
        { label: "Team & Skills", href: "/team", icon: "users" }
      ]
    },
    ...(simpleMode
      ? []
      : [
          {
            label: "Governance",
            items: [
              { label: "Calibration", href: "/calibration", icon: "target" },
              { label: "Compliance", href: "/compliance", icon: "shield", badge: expiring || undefined },
              { label: "Audit Trail", href: "/audit", icon: "history" }
            ] satisfies NavItem[]
          },
          {
            label: "Insights",
            items: [{ label: "Reports", href: "/reports", icon: "chart" }] satisfies NavItem[]
          }
        ]),
    {
      label: "Account",
      items: [{ label: "Settings", href: "/settings", icon: "settings" }]
    }
  ];

  const navId = useId();
  const activeGroup = groups.find((group) => group.items.some((item) => isActive(item.href, item.exact)))?.label ?? groups[0].label;
  const [openGroup, setOpenGroup] = useState<string | null>(activeGroup);

  // Navigating to a page inside another category reveals that category while
  // keeping the rest collapsed, so the rail stays short.
  useEffect(() => {
    setOpenGroup(activeGroup);
  }, [activeGroup, pathname]);

  return (
    <div className="flex h-full flex-col bg-[#08111F]">
      <div className="flex h-[68px] items-center gap-2.5 px-5">
        <LogoMark size={32} />
        <div className="leading-none">
          <div className="text-[16px] font-semibold tracking-[-0.02em] text-white">Optra Maintenance</div>
          <div className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#6E7F98]">equipment CMMS</div>
        </div>
      </div>

      <div className="mx-4 mb-4 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <span className="text-[11px] font-semibold text-[#C7D2E2]">{state.settings.organization}</span>
        </div>
        <div className="mt-1 pl-4 text-[10px] text-[#74849C]">{state.sites.length} sites · {state.devices.length} commissioned devices</div>
      </div>

      <nav className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-3 pb-4">
        {groups.map((group) => {
          const expanded = openGroup === group.label;
          const panelId = `${navId}-${group.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
          const alertCount = group.items.reduce((total, item) => total + (item.badge ?? 0), 0);
          return (
            <div key={group.label}>
              <button
                type="button"
                onClick={() => setOpenGroup(expanded ? null : group.label)}
                aria-expanded={expanded}
                aria-controls={panelId}
                className={cn(
                  "flex w-full items-center gap-1.5 rounded-md px-3 py-1.5 text-left text-[9.5px] font-bold uppercase tracking-[0.16em] transition focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#3ED6D6]/50",
                  expanded ? "text-[#8B9AB1]" : "text-[#5D6D84] hover:bg-white/[0.04] hover:text-[#A9B7CB]"
                )}
              >
                <span className="flex-1 truncate">{group.label}</span>
                {!expanded && alertCount > 0 && (
                  <span
                    aria-label={`${alertCount} open items`}
                    className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[9.5px] font-bold leading-none tabular-nums text-[#9DAABF]"
                    title={`${alertCount} open items`}
                  >
                    {alertCount}
                  </span>
                )}
                <Icon
                  name="chevronDown"
                  size={12}
                  className={cn("shrink-0 text-[#66758D] transition-transform duration-200", expanded ? "rotate-0" : "-rotate-90")}
                />
              </button>
              {expanded && (
                <div id={panelId} className="mt-1 space-y-0.5">
                  {group.items.map((item) => (
                    <NavLink key={item.href} item={item} active={isActive(item.href, item.exact)} onNavigate={onNavigate} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/[0.07] p-3">
        <Link href="/settings" onClick={onNavigate} className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition hover:bg-white/[0.05]">
          <Avatar name={currentUser.name} initials={currentUser.initials} size={30} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-semibold text-white">{currentUser.name}</div>
            <div className="truncate text-[10px] text-[#7E8DA5]">{currentUser.role} · {canAdmin ? "Full access" : canManage ? "Management access" : "Standard access"}</div>
          </div>
          <Icon name="chevronRight" size={14} className="text-[#66758D]" />
        </Link>
      </div>
    </div>
  );
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useStore();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const devices = useMemo(() => deviceMap(state), [state]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const simpleMode = state.settings.simpleMode;
    const pages = searchPages
      .filter((page) => !simpleMode || !SIMPLE_MODE_HIDDEN.has(page.href))
      .filter((page) => !q || page.name.toLowerCase().includes(q) || page.hint.toLowerCase().includes(q))
      .map((page) => ({ id: page.href, title: page.name, subtitle: page.hint, href: page.href, icon: page.icon, type: "Page" }));
    const assets = state.devices
      .filter((device) => !q || `${device.name} ${device.tag} ${device.manufacturer} ${device.model} ${device.serial}`.toLowerCase().includes(q))
      .slice(0, q ? 6 : 3)
      .map((device) => ({ id: device.id, title: `${device.name}`, subtitle: `${device.tag} · ${device.manufacturer} · ${device.serial}`, href: `/assets/${device.id}`, icon: "monitor" as IconName, type: "Asset" }));
    const orders = state.workOrders
      .filter((wo) => !q || `${wo.id} ${wo.title} ${devices.get(wo.deviceId)?.name ?? ""}`.toLowerCase().includes(q))
      .slice(0, q ? 6 : 3)
      .map((wo) => ({ id: wo.id, title: `${wo.id} · ${wo.title}`, subtitle: `${wo.status} · ${wo.priority} priority`, href: `/work-orders/${wo.id}`, icon: "wrench" as IconName, type: "Work order" }));
    return [...pages, ...assets, ...orders];
  }, [query, state.devices, state.workOrders, devices]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  if (!open) return null;

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#07101D]/60 p-3 backdrop-blur-[2px] sm:p-6 lg:left-[var(--modal-inset,0px)]" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Command palette" className="w-full max-w-xl animate-scale-in overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Icon name="search" size={18} className="text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") { event.preventDefault(); setActive((value) => Math.min(results.length - 1, value + 1)); }
              if (event.key === "ArrowUp") { event.preventDefault(); setActive((value) => Math.max(0, value - 1)); }
              if (event.key === "Enter" && results[active]) go(results[active].href);
            }}
            placeholder="Search assets, work orders, pages…"
            className="h-14 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted/70"
          />
          <Kbd>ESC</Kbd>
        </div>
        <div className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <div className="px-4 py-10 text-center text-[13px] text-muted">No matches for “{query}”. Try a device name, tag, or work order number.</div>
          )}
          {results.map((result, index) => (
            <button
              key={`${result.type}-${result.id}`}
              onMouseEnter={() => setActive(index)}
              onClick={() => go(result.href)}
              className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition", index === active ? "bg-raised" : "hover:bg-raised/60")}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface text-muted ring-1 ring-line">
                <Icon name={result.icon} size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-ink">{result.title}</span>
                <span className="block truncate text-[11px] text-muted">{result.subtitle}</span>
              </span>
              <span className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">{result.type}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 border-t border-line bg-raised/60 px-4 py-2.5 text-[10.5px] text-muted">
          <span className="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
          <span className="flex items-center gap-1.5"><Kbd>↵</Kbd> open</span>
          <span className="ml-auto flex items-center gap-1.5"><Kbd>⌘</Kbd><Kbd>K</Kbd> anywhere</span>
        </div>
      </div>
    </div>
  );
}

function NotificationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, markRead, markAllRead } = useStore();
  const router = useRouter();
  const unread = state.notifications.filter((notification) => !notification.read).length;
  const toneMap: Record<string, Tone> = { critical: "danger", warning: "warn", info: "info", success: "good" };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={<span className="flex items-center gap-2">Notifications {unread > 0 && <Badge tone="danger">{unread} new</Badge>}</span>}
      subtitle="Alerts across maintenance, compliance, and inventory"
      width="max-w-md"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-muted">{unread} unread of {state.notifications.length}</span>
          <button onClick={markAllRead} className="text-[12px] font-semibold text-brand hover:underline">Mark all as read</button>
        </div>
      }
    >
      <div className="space-y-2">
        {state.notifications.map((notification) => (
          <button
            key={notification.id}
            onClick={() => {
              markRead(notification.id);
              onClose();
              if (notification.href) router.push(notification.href);
            }}
            className={cn(
              "flex w-full gap-3 rounded-xl border p-3 text-left transition hover:bg-raised",
              notification.read ? "border-line bg-surface" : "border-brand/25 bg-brand-50/50 dark:border-brand-500/25 dark:bg-brand-500/[0.06]"
            )}
          >
            <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
              notification.type === "critical" && "bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300",
              notification.type === "warning" && "bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300",
              notification.type === "info" && "bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300",
              notification.type === "success" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300"
            )}>
              <Icon name={notification.type === "critical" ? "alert" : notification.type === "warning" ? "clock" : notification.type === "success" ? "checkCircle" : "info"} size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-start justify-between gap-2">
                <span className={cn("text-[12.5px] leading-snug", notification.read ? "font-medium text-ink" : "font-semibold text-ink")}>{notification.title}</span>
                <span className="shrink-0 text-[10px] text-muted">{relativeTime(notification.at)}</span>
              </span>
              <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">{notification.detail}</span>
              <span className="mt-1.5 inline-flex"><Badge tone={toneMap[notification.type]}>{notification.type}</Badge></span>
            </span>
          </button>
        ))}
      </div>
    </Drawer>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, hydrated, updateSettings, toast, currentUser, signOut, canAdmin, canManage } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);
  const unread = state.notifications.filter((notification) => !notification.read).length;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(event.target as Node)) setUserOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setUserOpen(false);
  }, [pathname]);

  const segments = pathname.split("/").filter(Boolean);
  const base = segments[0] ?? "";
  let title = pageTitles[base] ?? "Optra Maintenance";
  if (base === "assets" && segments[1]) {
    const device = state.devices.find((item) => item.id === segments[1]);
    title = device ? device.tag : "Asset";
  }
  if (base === "work-orders" && segments[1]) {
    title = segments[1];
  }
  if (base === "tickets" && segments[1]) {
    title = segments[1];
  }

  // The workspace mixes seeded timestamps and browser-stored state, which cannot
  // match the server render. Wait for hydration so the first client paint agrees.
  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-4">
          <LogoMark size={44} />
          <div className="text-[13px] font-semibold text-ink">Optra Maintenance</div>
          <div className="h-1 w-36 overflow-hidden rounded-full bg-line">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-brand" />
          </div>
          <div className="text-[11px] text-muted">Loading workspace…</div>
        </div>
      </div>
    );
  }

  return (
    <div id="app-root" className="min-h-screen [--modal-inset:0px] lg:[--modal-inset:248px]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] lg:block">
        <SidebarContent pathname={pathname} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-[#07101D]/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[268px] animate-slide-in shadow-pop">
            <SidebarContent pathname={pathname} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-xl">
          <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button onClick={() => setMobileOpen(true)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-raised lg:hidden" aria-label="Open navigation">
              <Icon name="menu" size={20} />
            </button>

            <div className="hidden min-w-0 items-center gap-2 text-[12px] text-muted sm:flex">
              <span className="font-medium">Workspace</span>
              <Icon name="chevronRight" size={13} className="text-muted/60" />
              <span className="truncate font-semibold text-ink">{title}</span>
            </div>

            <div className="flex-1" />

            <button
              onClick={() => setCommandOpen(true)}
              className="group hidden h-9 w-[230px] items-center gap-2 rounded-lg border border-line bg-raised/70 px-3 text-left text-[12px] text-muted transition hover:border-brand/30 hover:bg-surface md:flex"
            >
              <Icon name="search" size={15} />
              <span className="flex-1">Search anything…</span>
              <Kbd>⌘K</Kbd>
            </button>

            <button onClick={() => setCommandOpen(true)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-raised md:hidden" aria-label="Search">
              <Icon name="search" size={18} />
            </button>

            <div className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface px-2 sm:flex">
              <Icon name="building" size={14} className="text-muted" />
              <select
                value={state.settings.activeSite}
                onChange={(event) => updateSettings({ activeSite: event.target.value })}
                aria-label="Active site"
                className="h-8 max-w-[170px] bg-transparent text-[11.5px] font-semibold text-ink outline-none"
              >
                <option value="all">All sites</option>
                {state.sites.map((site) => (
                  <option key={site.id} value={site.id}>{site.short}</option>
                ))}
              </select>
            </div>

            <button onClick={() => updateSettings({ theme: state.settings.theme === "dark" ? "light" : "dark" })} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-ink" aria-label="Toggle theme">
              <Icon name={state.settings.theme === "dark" ? "sun" : "moon"} size={17} />
            </button>

            <button onClick={() => setNotificationsOpen(true)} className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-ink" aria-label="Notifications">
              <Icon name="bell" size={18} />
              {unread > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">{unread}</span>}
            </button>

            <div className="relative" ref={userRef}>
              <button onClick={() => setUserOpen((value) => !value)} className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-1.5 transition hover:bg-raised">
                <Avatar name={currentUser.name} initials={currentUser.initials} size={30} />
                <span className="hidden text-left sm:block">
                  <span className="block text-[11.5px] font-semibold leading-tight text-ink">{currentUser.name}</span>
                  <span className="block text-[9.5px] leading-tight text-muted">{currentUser.role}</span>
                </span>
                <Icon name="chevronDown" size={13} className="hidden text-muted sm:block" />
              </button>

              {userOpen && (
                <div className="absolute right-0 top-12 z-50 w-72 animate-scale-in overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
                  <div className="border-b border-line px-4 py-3">
                    <div className="text-[12px] font-semibold text-ink">{currentUser.name}</div>
                    <div className="mt-0.5 truncate text-[10.5px] text-muted">{currentUser.email}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <Badge tone={currentUser.role === "Admin" ? "purple" : currentUser.role === "Manager" ? "info" : "neutral"}>{currentUser.role}</Badge>
                      <span className="text-[10px] text-muted">{canAdmin ? "Workspace administrator" : canManage ? "Management access" : "Standard access"}</span>
                    </div>
                  </div>
                  <div className="p-1.5">
                    <Link href="/settings" onClick={() => setUserOpen(false)} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12px] text-muted transition hover:bg-raised hover:text-ink">
                      <Icon name="settings" size={15} /> Account & workspace settings
                    </Link>
                    <button onClick={() => { setUserOpen(false); void signOut(); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12px] text-muted transition hover:bg-raised hover:text-ink">
                      <Icon name="logout" size={15} /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="relative z-10 mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7">{children}</main>
      </div>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      <NotificationsPanel open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      <Toast toast={toast} />
    </div>
  );
}
