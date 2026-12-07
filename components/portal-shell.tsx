"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { LogoMark, Icon, type IconName } from "./icons";

const nav: { href: string; label: string; icon: IconName }[] = [
  { href: "/portal", label: "Overview", icon: "grid" },
  { href: "/portal/devices", label: "My devices", icon: "box" },
  { href: "/portal/work-orders", label: "Work orders", icon: "clipboard" },
  { href: "/portal/tickets", label: "Service requests", icon: "alert" }
];

export function PortalShell({ children }: { children: React.ReactNode }) {
  const { currentUser, state, signOut, updateSettings } = useStore();
  const pathname = usePathname();
  const client = state.clients[0];
  const dark = state.settings.theme === "dark";
  return (
    <div className="min-h-screen bg-canvas">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 border-r border-line bg-surface lg:flex lg:flex-col">
          <div className="flex items-center gap-3 border-b border-line px-5 py-5">
            <LogoMark size={36} />
            <div>
              <div className="text-sm font-semibold text-ink">Optra Maintenance</div>
              <div className="text-xs text-muted">Client portal</div>
            </div>
          </div>
          <nav className="flex-1 space-y-1 p-3">
            {nav.map((item) => {
              const active = item.href === "/portal" ? pathname === "/portal" : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition", active ? "bg-brand text-white" : "text-muted hover:bg-raised hover:text-ink")}>
                  <Icon name={item.icon} size={16} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-line p-4">
            <div className="text-sm font-medium text-ink">{currentUser.name}</div>
            <div className="text-xs text-muted">{client?.name || "Client account"}</div>
            <button onClick={signOut} className="mt-3 text-xs font-medium text-muted transition hover:text-ink">Sign out</button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3 lg:px-8">
            <div className="flex items-center gap-3">
              <div className="lg:hidden"><LogoMark size={32} /></div>
              <div>
                <div className="text-sm font-semibold text-ink">{client?.name || "Client portal"}</div>
                <div className="text-xs text-muted">Submit and track service requests</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <nav className="flex gap-1 lg:hidden">
                {nav.map((item) => {
                  const active = item.href === "/portal" ? pathname === "/portal" : pathname.startsWith(item.href);
                  return <Link key={item.href} href={item.href} className={cn("rounded-md px-2 py-1.5 text-xs font-medium transition", active ? "bg-brand text-white" : "text-muted hover:bg-raised hover:text-ink")}>{item.label}</Link>;
                })}
              </nav>
              <button
                onClick={() => updateSettings({ theme: dark ? "light" : "dark" })}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-ink"
                aria-label="Toggle theme"
              >
                <Icon name={dark ? "sun" : "moon"} size={17} />
              </button>
              <button onClick={signOut} className="hidden rounded-md border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-raised hover:text-ink sm:inline-flex lg:hidden">Sign out</button>
            </div>
          </header>
          <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
