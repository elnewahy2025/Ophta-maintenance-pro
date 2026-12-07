"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icons";

export type Tone = "good" | "warn" | "danger" | "info" | "neutral" | "purple";

const badgeTones: Record<Tone, string> = {
  good: "bg-[#E7F6EF] text-[#0C6B4F] ring-[#BFE7D9] dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  warn: "bg-[#FDF3E1] text-[#8A5A04] ring-[#F3DFB6] dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20",
  danger: "bg-[#FCEBED] text-[#A51F31] ring-[#F5C9CF] dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/20",
  info: "bg-[#EAF1FF] text-[#1D4FBF] ring-[#CFDDFB] dark:bg-blue-400/10 dark:text-blue-300 dark:ring-blue-400/20",
  neutral: "bg-[#F1F4F8] text-[#52617A] ring-[#E1E7EF] dark:bg-slate-400/10 dark:text-slate-300 dark:ring-slate-400/20",
  purple: "bg-[#F1EDFF] text-[#5B3CC4] ring-[#DDD4FB] dark:bg-violet-400/10 dark:text-violet-300 dark:ring-violet-400/20"
};

const dotTones: Record<Tone, string> = {
  good: "bg-[#12805C] dark:bg-emerald-400",
  warn: "bg-[#C77D0A] dark:bg-amber-400",
  danger: "bg-[#D93A4A] dark:bg-rose-400",
  info: "bg-[#2D6BFF] dark:bg-blue-400",
  neutral: "bg-[#7A879B] dark:bg-slate-400",
  purple: "bg-[#7C5CFC] dark:bg-violet-400"
};

export function Badge({ children, tone = "neutral", dot = false, className }: { children: React.ReactNode; tone?: Tone; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none ring-1 ring-inset", badgeTones[tone], className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dotTones[tone])} />}
      {children}
    </span>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "subtle" | "dark";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  iconRight?: IconName;
};

const buttonVariants: Record<string, string> = {
  primary: "bg-brand text-white shadow-sm hover:bg-brand-600 active:bg-brand-700",
  secondary: "border border-line bg-surface text-ink shadow-sm hover:bg-raised",
  ghost: "text-muted hover:bg-raised hover:text-ink",
  danger: "bg-danger text-white shadow-sm hover:brightness-95",
  subtle: "bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-100",
  dark: "bg-[#0D1726] text-white hover:bg-[#18243A] dark:bg-white dark:text-[#0D1726] dark:hover:bg-slate-200"
};

const buttonSizes: Record<string, string> = {
  sm: "h-8 gap-1.5 px-2.5 text-[12px]",
  md: "h-9.5 gap-2 px-3.5 text-[13px]",
  lg: "h-11 gap-2 px-5 text-sm"
};

export function Button({ variant = "secondary", size = "md", icon, iconRight, className, children, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex select-none items-center justify-center rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      {...props}
    >
      {icon && <Icon name={icon} size={size === "sm" ? 14 : 16} />}
      {children}
      {iconRight && <Icon name={iconRight} size={size === "sm" ? 14 : 16} />}
    </button>
  );
}

export function IconButton({ icon, label, className, ...props }: { icon: IconName; label: string; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn("inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-ink disabled:opacity-40", className)}
      {...props}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

export function Card({ children, className, hover = false }: { children: React.ReactNode; className?: string; hover?: boolean }) {
  return (
    <div className={cn("rounded-xl border border-line bg-surface shadow-card", hover && "transition hover:-translate-y-0.5 hover:shadow-pop", className)}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className }: { title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4", className)}>
      <div>
        <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[12px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = "md" }: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  if (typeof document === "undefined") return null;
  const widths = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-4xl", xl: "max-w-6xl" };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#07101D]/55 p-3 backdrop-blur-[2px] sm:p-6 lg:left-[var(--modal-inset,0px)]" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={cn("animate-scale-in my-auto flex max-h-[calc(100dvh-1.5rem)] w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-pop sm:max-h-[calc(100dvh-3rem)]", widths[size])} role="dialog" aria-modal="true">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h2 className="text-base font-semibold tracking-[-0.015em] text-ink">{title}</h2>
            {subtitle && <p className="mt-1 text-[12.5px] text-muted">{subtitle}</p>}
          </div>
          <IconButton icon="x" label="Close" onClick={onClose} className="-mr-1 -mt-1" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-raised/60 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.getElementById("app-root") ?? document.body
  );
}

export function Drawer({ open, onClose, title, subtitle, children, footer, width = "max-w-xl" }: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#07101D]/45 backdrop-blur-[1px]" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={cn("animate-slide-in flex h-full w-full flex-col border-l border-line bg-surface shadow-pop", width)}>
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
          <div className="min-w-0">
            <div className="text-base font-semibold tracking-[-0.01em] text-ink">{title}</div>
            {subtitle && <div className="mt-1 text-[12.5px] text-muted">{subtitle}</div>}
          </div>
          <IconButton icon="x" label="Close" onClick={onClose} />
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="border-t border-line bg-raised/60 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Progress({ value, tone = "good", className, showLabel = false, label }: { value: number; tone?: Tone; className?: string; showLabel?: boolean; label?: string }) {
  const colors: Record<Tone, string> = {
    good: "bg-[#12805C]",
    warn: "bg-[#C77D0A]",
    danger: "bg-[#D93A4A]",
    info: "bg-[#2D6BFF]",
    neutral: "bg-[#94A3B8]",
    purple: "bg-[#7C5CFC]"
  };
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <div className={cn("h-full rounded-full transition-all", colors[tone])} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
      {showLabel && <span className="w-9 text-right text-[11px] font-semibold tabular-nums text-muted">{Math.round(value)}%</span>}
      {label && <span className="text-[11px] font-medium text-muted">{label}</span>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className }: { tabs: { id: string; label: string; count?: number }[]; value: string; onChange: (id: string) => void; className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-1 border-b border-line", className)}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "relative -mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-[12.5px] font-semibold transition",
            value === tab.id ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"
          )}
        >
          {tab.label}
          {typeof tab.count === "number" && (
            <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] tabular-nums", value === tab.id ? "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-100" : "bg-raised text-muted")}>{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

const avatarColors = [
  "bg-[#E7F6F4] text-[#0A6B65] dark:bg-teal-400/15 dark:text-teal-200",
  "bg-[#EAF1FF] text-[#1D4FBF] dark:bg-blue-400/15 dark:text-blue-200",
  "bg-[#F1EDFF] text-[#5B3CC4] dark:bg-violet-400/15 dark:text-violet-200",
  "bg-[#FDF3E1] text-[#8A5A04] dark:bg-amber-400/15 dark:text-amber-200",
  "bg-[#FCEBED] text-[#A51F31] dark:bg-rose-400/15 dark:text-rose-200"
];

export function Avatar({ name, initials, size = 32, className }: { name?: string; initials?: string; size?: number; className?: string }) {
  const value = initials ?? (name ?? "?").split(" ").map((part) => part[0]).slice(0, 2).join("");
  const color = avatarColors[(value.charCodeAt(0) + (value.charCodeAt(1) || 0)) % avatarColors.length];
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", color, className)}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.34) }}
      title={name}
    >
      {value}
    </span>
  );
}

export function Field({ label, children, hint, required, className }: { label: string; children: React.ReactNode; hint?: string; required?: boolean; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-[12px] font-semibold text-ink">
        {label} {required && <span className="text-danger">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </label>
  );
}

const fieldClasses = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none transition placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:opacity-60";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(fieldClasses, "h-9.5", props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(fieldClasses, "h-9.5 appearance-none bg-[length:16px] bg-[right_0.65rem_center] bg-no-repeat pr-9", props.className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%237A879B' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(fieldClasses, "min-h-[88px] resize-y", props.className)} />;
}

export function SearchInput({ value, onChange, placeholder = "Search…", className }: { value: string; onChange: (value: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn(fieldClasses, "h-9.5 pl-9")}
      />
      {value && (
        <button onClick={() => onChange("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:bg-raised">
          <Icon name="x" size={13} />
        </button>
      )}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.13em] text-brand">{eyebrow}</div>}
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.035em] text-ink">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon = "inbox", title, description, action }: { icon?: IconName; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-raised text-muted">
        <Icon name={icon} size={22} />
      </div>
      <div className="text-sm font-semibold text-ink">{title}</div>
      {description && <div className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{children}</h2>
      {action}
    </div>
  );
}

export function Toast({ toast }: { toast: { message: string; tone: "success" | "info" | "warning" | "error" } | null }) {
  if (!toast) return null;
  const tones = {
    success: { icon: "checkCircle" as IconName, cls: "border-emerald-200 bg-[#F0FAF5] text-[#0C6B4F] dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200" },
    info: { icon: "info" as IconName, cls: "border-blue-200 bg-[#F2F6FF] text-[#1D4FBF] dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-200" },
    warning: { icon: "alert" as IconName, cls: "border-amber-200 bg-[#FFF9EC] text-[#8A5A04] dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200" },
    error: { icon: "xCircle" as IconName, cls: "border-rose-200 bg-[#FFF3F4] text-[#A51F31] dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-200" }
  };
  const tone = tones[toast.tone];
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-[60] animate-fade-in">
      <div className={cn("flex items-center gap-2.5 rounded-xl border px-4 py-3 text-[13px] font-semibold shadow-pop", tone.cls)}>
        <Icon name={tone.icon} size={17} />
        {toast.message}
      </div>
    </div>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-line bg-raised px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted">{children}</kbd>;
}
