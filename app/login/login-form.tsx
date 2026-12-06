"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogoMark, Icon } from "@/components/icons";
import { Badge, Button, Field, Input } from "@/components/ui";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
        credentials: "same-origin"
      });
      const data = (await response.json().catch(() => null)) as { message?: string; user?: { role?: string } } | null;
      if (!response.ok) {
        setError(data?.message ?? "Sign-in failed. Try again.");
        setBusy(false);
        return;
      }
      router.replace(data?.user?.role === "Client" ? "/portal" : "/");
      router.refresh();
    } catch {
      setError("The server could not be reached. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="relative hidden overflow-hidden bg-[#08111F] p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: "radial-gradient(700px 500px at 20% 0%, rgba(62,214,214,.16), transparent 60%), radial-gradient(600px 400px at 100% 100%, rgba(45,107,255,.18), transparent 60%)" }} />
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <LogoMark size={36} />
            <div>
              <div className="text-[18px] font-semibold tracking-[-0.02em] text-white">Optra Maintenance</div>
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#6E7F98]">Equipment maintenance management</div>
            </div>
          </div>

          <h1 className="mt-16 max-w-lg text-[38px] font-semibold leading-[1.08] tracking-[-0.04em] text-white xl:text-[44px]">
            Every device. Every service event. <span className="text-[#5FE3E3]">One source of truth.</span>
          </h1>
          <p className="mt-5 max-w-md text-[14px] leading-relaxed text-[#9EACC0]">
            Maintenance, calibration, compliance, and lifecycle management for equipment service companies, workshops, and customer facilities.
          </p>

          <div className="mt-10 grid max-w-lg grid-cols-2 gap-3">
            {[
              { icon: "shieldCheck" as const, title: "Audit-ready", detail: "ISO 13485, MDR, FDA" },
              { icon: "target" as const, title: "Calibration", detail: "NIST traceability" },
              { icon: "activity" as const, title: "Predictive", detail: "Uptime & MTBF insight" },
              { icon: "wrench" as const, title: "Zero blind spots", detail: "Every OEM and in-house job" }
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-3.5 backdrop-blur">
                <Icon name={item.icon} size={17} className="text-[#5FE3E3]" />
                <div className="mt-2 text-[12px] font-semibold text-white">{item.title}</div>
                <div className="mt-0.5 text-[10.5px] text-[#8291A8]">{item.detail}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-end justify-between gap-6 border-t border-white/[0.08] pt-6">
          <div>
            <div className="text-[18px] font-semibold tracking-[-0.02em] text-white">Server-side RBAC</div>
            <div className="text-[10.5px] text-[#8291A8]">Every write is checked against your role</div>
          </div>
          <Badge tone="good" dot>Workspace secured</Badge>
        </div>
      </div>

      <div className="flex items-center justify-center bg-canvas px-5 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <LogoMark size={34} />
            <div>
              <div className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Optra Maintenance</div>
              <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Maintenance CMMS</div>
            </div>
          </div>

          <div className="mb-7">
            <div className="text-[11px] font-bold uppercase tracking-[0.13em] text-brand">Maintenance operations</div>
            <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.03em] text-ink">Welcome back</h2>
            <p className="mt-1.5 text-[13px] text-muted">Sign in to your maintenance workspace.</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <Field label="Work email" required>
              <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" autoComplete="username" required autoFocus />
            </Field>
            <Field label="Password" required>
              <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" autoComplete="current-password" required />
            </Field>

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-1 text-[11.5px]">
              <label className="flex items-center gap-2 text-muted">
                <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="h-3.5 w-3.5 rounded border-line accent-[#0E7C86]" />
                Keep me signed in
              </label>
              <span className="text-[10.5px] text-muted">Sessions expire automatically</span>
            </div>

            <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={busy}>
              {busy ? "Signing in…" : "Sign in to Optra Maintenance"}
            </Button>
          </form>

          <p className="mt-5 text-center text-[12px] text-muted">
            New client?{" "}
            <Link href="/signup" className="font-semibold text-brand hover:underline">
              Create a service account
            </Link>
          </p>

          <div className="mt-6 flex items-start gap-2 rounded-lg border border-line bg-surface px-3.5 py-3 text-[11px] leading-relaxed text-muted">
            <Icon name="shieldCheck" size={15} className="mt-0.5 shrink-0 text-brand" />
            <span>Access is role-controlled and every change is recorded in the tamper-evident audit trail. Contact an administrator if you need an account or a password reset.</span>
          </div>

          <div className="mt-8 flex items-center justify-between text-[10.5px] text-muted">
            <span>© 2026 Optra Maintenance</span>
            <span className="flex items-center gap-3"><span>Privacy</span><span>Security</span><span>Support</span></span>
          </div>
        </div>
      </div>
    </div>
  );
}
