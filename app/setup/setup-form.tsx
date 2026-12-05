"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogoMark, Icon } from "@/components/icons";
import { Badge, Button, Field, Input } from "@/components/ui";

export function SetupForm() {
  const router = useRouter();
  const [organization, setOrganization] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [seed, setSeed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organization, name, email, password, seedSampleData: seed }),
        credentials: "same-origin"
      });
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        setError(payload?.message ?? "Setup could not be completed.");
        setBusy(false);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("The server could not be reached. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[0.95fr_1.05fr]">
      <div className="relative hidden overflow-hidden bg-[#08111F] p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: "radial-gradient(700px 500px at 20% 0%, rgba(62,214,214,.16), transparent 60%), radial-gradient(600px 400px at 100% 100%, rgba(45,107,255,.18), transparent 60%)" }} />
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <LogoMark size={36} />
            <div>
              <div className="text-[18px] font-semibold tracking-[-0.02em] text-white">Optra Maintenance</div>
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#6E7F98]">Equipment device management</div>
            </div>
          </div>
          <h1 className="mt-16 max-w-lg text-[38px] font-semibold leading-[1.08] tracking-[-0.04em] text-white xl:text-[44px]">
            Commission your workspace. <span className="text-[#5FE3E3]">Start audit-ready.</span>
          </h1>
          <p className="mt-5 max-w-md text-[14px] leading-relaxed text-[#9EACC0]">
            Create the first administrator account. Optra Maintenance stores every device, service event, and signature in an auditable server-side database.
          </p>
          <div className="mt-10 max-w-md space-y-3">
            {[
              "Encrypted credentials with scrypt password hashing",
              "Server-enforced roles and per-request CSRF protection",
              "Tamper-evident audit chain for every change",
              "Nightly-friendly SQLite backups and health checks"
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-[12px] text-[#B9C7D8]">
                <Icon name="checkCircle" size={15} className="mt-0.5 shrink-0 text-[#5FE3E3]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="relative border-t border-white/[0.08] pt-6">
          <Badge tone="good" dot>First-run setup</Badge>
          <div className="mt-2 text-[11px] text-[#8291A8]">This screen disappears once an administrator exists.</div>
        </div>
      </div>

      <div className="flex items-center justify-center bg-canvas px-5 py-12">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <LogoMark size={34} />
            <div>
              <div className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Optra Maintenance</div>
              <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Equipment CMMS</div>
            </div>
          </div>

          <div className="mb-7">
            <div className="text-[11px] font-bold uppercase tracking-[0.13em] text-brand">Workspace setup</div>
            <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.03em] text-ink">Create your administrator</h2>
            <p className="mt-1.5 text-[13px] text-muted">You can invite the rest of the siteal engineering team later.</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <Field label="Organization name" required>
              <Input value={organization} onChange={(event) => setOrganization(event.target.value)} placeholder="e.g. Optra Maintenance Services" required autoFocus />
            </Field>
            <Field label="Your full name" required>
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Layla Haddad" autoComplete="name" required />
            </Field>
            <Field label="Work email" required>
              <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@site.com" autoComplete="username" required />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Password" hint="At least 12 characters, including a letter and a number." required>
                <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••••••" autoComplete="new-password" minLength={12} required />
              </Field>
              <Field label="Confirm password" required>
                <Input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="••••••••••••" autoComplete="new-password" minLength={12} required />
              </Field>
            </div>

            <label className="flex items-start gap-2.5 rounded-lg border border-line bg-surface px-3.5 py-3">
              <input type="checkbox" checked={seed} onChange={(event) => setSeed(event.target.checked)} className="mt-0.5 h-3.5 w-3.5 rounded border-line accent-[#0E7C86]" />
              <span>
                <span className="block text-[11.5px] font-semibold text-ink">Load the sample equipment dataset</span>
                <span className="mt-0.5 block text-[10.5px] leading-relaxed text-muted">18 devices, work orders, PM schedules, inventory, vendors, and compliance records. Recommended for a first evaluation.</span>
              </span>
            </label>

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={busy}>
              {busy ? "Creating workspace…" : "Create workspace"}
            </Button>
          </form>

          <div className="mt-8 flex items-center justify-between text-[10.5px] text-muted">
            <span>© 2026 Optra Maintenance</span>
            <span>Self-hosted · SQLite</span>
          </div>
        </div>
      </div>
    </div>
  );
}
