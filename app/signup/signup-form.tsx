"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogoMark, Icon } from "@/components/icons";
import { Button, Field, Input } from "@/components/ui";

function passwordScore(value: string): { score: number; label: string } {
  let score = 0;
  if (value.length >= 12) score += 1;
  if (value.length >= 16) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/[0-9]/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  if (score <= 1) return { score, label: "Weak" };
  if (score <= 3) return { score, label: "Fair" };
  return { score, label: "Strong" };
}

export function SignupForm() {
  const router = useRouter();
  const [company, setCompany] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const strength = useMemo(() => passwordScore(password), [password]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Use at least 12 characters and include a letter and a number.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company, name, email, phone, password }),
        credentials: "same-origin"
      });
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        setError(data?.message ?? "Account creation failed. Try again.");
        setBusy(false);
        return;
      }
      router.replace("/portal");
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
            Raise a service request. <span className="text-[#5FE3E3]">Track it to resolution.</span>
          </h1>
          <p className="mt-5 max-w-md text-[14px] leading-relaxed text-[#9EACC0]">
            Create your company account, describe the equipment issue, attach photos, and follow every update from our service team.
          </p>

          <div className="mt-10 space-y-3">
            {[
              { icon: "send" as const, title: "Submit in minutes", detail: "One form captures the equipment, symptoms, photos, and access notes." },
              { icon: "clipboard" as const, title: "Live progress", detail: "See triage, assignment, visit planning, and the linked work order." },
              { icon: "mail" as const, title: "Email + in-app updates", detail: "Get notified when our team replies or schedules a visit." }
            ].map((item) => (
              <div key={item.title} className="flex gap-3 rounded-xl border border-white/[0.08] bg-white/[0.04] p-3.5 backdrop-blur">
                <Icon name={item.icon} size={18} className="mt-0.5 shrink-0 text-[#5FE3E3]" />
                <div>
                  <div className="text-[12px] font-semibold text-white">{item.title}</div>
                  <div className="mt-0.5 text-[10.5px] leading-relaxed text-[#8291A8]">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-end justify-between gap-6 border-t border-white/[0.08] pt-6">
          <div>
            <div className="text-[18px] font-semibold tracking-[-0.02em] text-white">Your own workspace</div>
            <div className="text-[10.5px] text-[#8291A8]">Only your company sees your requests and equipment</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center bg-canvas px-5 py-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <LogoMark size={34} />
            <div>
              <div className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Optra Maintenance</div>
              <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Client service portal</div>
            </div>
          </div>

          <div className="mb-7">
            <div className="text-[11px] font-bold uppercase tracking-[0.13em] text-brand">Client sign-up</div>
            <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.03em] text-ink">Create your account</h2>
            <p className="mt-1.5 text-[13px] text-muted">One account per company. You can submit service requests right away.</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <Field label="Company" required>
              <Input value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Acme Manufacturing" autoComplete="organization" required autoFocus />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Your name" required>
                <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Jamie Lee" autoComplete="name" required />
              </Field>
              <Field label="Phone">
                <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+1 (555) 010-2200" autoComplete="tel" />
              </Field>
            </div>
            <Field label="Work email" required>
              <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" autoComplete="email" required />
            </Field>
            <Field label="Password" required hint="At least 12 characters with a letter and a number.">
              <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="????????" autoComplete="new-password" required />
            </Field>
            {password && (
              <div className="flex items-center gap-2 text-[10.5px]">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                  <div className={strength.score <= 1 ? "h-full bg-rose-500" : strength.score <= 3 ? "h-full bg-amber-500" : "h-full bg-emerald-500"} style={{ width: `${Math.max(20, (strength.score / 5) * 100)}%` }} />
                </div>
                <span className="w-12 text-right font-semibold text-muted">{strength.label}</span>
              </div>
            )}
            <Field label="Confirm password" required>
              <Input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="????????" autoComplete="new-password" required />
            </Field>

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={busy}>
              {busy ? "Creating account?" : "Create client account"}
            </Button>
          </form>

          <p className="mt-5 text-center text-[12px] text-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-brand hover:underline">
              Sign in
            </Link>
          </p>

          <div className="mt-6 flex items-start gap-2 rounded-lg border border-line bg-surface px-3.5 py-3 text-[11px] leading-relaxed text-muted">
            <Icon name="shieldCheck" size={15} className="mt-0.5 shrink-0 text-brand" />
            <span>Your account is scoped to your company only. Every request and reply is recorded for a complete service history.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
