"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { fmtDateTime } from "@/lib/utils";
import { PASSWORD_HINT, passwordProblem } from "@/lib/password-policy";
import { Badge, Button, Card, CardHeader, Field, Input, Modal, Select } from "./ui";
import { Icon } from "./icons";

const ROLES: Role[] = ["Admin", "Manager", "Technician", "Viewer", "Client"];

function NewUserModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, createUser } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("Technician");
  const [password, setPassword] = useState("");
  const [teamMemberId, setTeamMemberId] = useState("");
  const [clientId, setClientId] = useState("");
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
    setError(null);
    setBusy(true);
    const id = await createUser({
      name: name.trim(),
      email: email.trim(),
      role,
      password,
      teamMemberId: teamMemberId || null,
      clientId: role === "Client" ? clientId || null : null
    });
    setBusy(false);
    if (!id) {
      setError("The account could not be created. Check the name, email, role and password.");
      return;
    }
    setName("");
    setEmail("");
    setPassword("");
    setTeamMemberId("");
    setClientId("");
    setRole("Technician");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create user account"
      subtitle="Grant access with a server-enforced role and a strong initial password."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" icon="userPlus" onClick={submit} disabled={busy}>
            {busy ? "Creating…" : "Create account"}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Full name" required>
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nadia Rahman" required />
        </Field>
        <Field label="Work email" required>
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nadia@example.com" required />
        </Field>
        <Field label="Role">
          <Select value={role} onChange={(event) => setRole(event.target.value as Role)}>
            {ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
        </Field>
        {role === "Client" && (
          <Field label="Client company" hint="Scopes the portal to this client's devices, work orders, and service requests.">
            <Select value={clientId} onChange={(event) => setClientId(event.target.value)}>
              <option value="">Select client…</option>
              {state.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Linked team member" hint="Optional. Links sign-off and assignment to the roster.">
          <Select value={teamMemberId} onChange={(event) => setTeamMemberId(event.target.value)}>
            <option value="">No linked team member</option>
            {state.team.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
          </Select>
        </Field>
        <Field label="Initial password" hint={PASSWORD_HINT} required className="sm:col-span-2">
          <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={12} required />
        </Field>
        {error && <p className="text-[11.5px] font-medium text-danger sm:col-span-2">{error}</p>}
      </form>
    </Modal>
  );
}

export function PasswordModal({ userId, name, onClose }: { userId: string; name: string; onClose: () => void }) {
  const { setUserPassword } = useStore();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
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
    const id = await setUserPassword(userId, password);
    setBusy(false);
    if (!id) setError("The password could not be changed. Try again.");
    if (id) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Reset password · ${name}`}
      subtitle="The new password takes effect immediately and revokes all existing sessions."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" icon="key" onClick={submit} disabled={busy}>{busy ? "Saving…" : "Reset password"}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password" hint={PASSWORD_HINT} required>
          <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={12} required />
        </Field>
        <Field label="Confirm new password" required>
          <Input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" minLength={12} required />
        </Field>
        {error && <p className="text-[11.5px] font-medium text-danger">{error}</p>}
      </form>
    </Modal>
  );
}

export function UserAdmin() {
  const { state, currentUser, updateUser } = useStore();
  const [createOpen, setCreateOpen] = useState(false);
  const [passwordUser, setPasswordUser] = useState<{ id: string; name: string } | null>(null);

  if (currentUser.role !== "Admin") {
    return (
      <Card>
        <CardHeader title="User accounts" subtitle="Only workspace administrators can manage accounts." action={<Badge tone="neutral">Admin only</Badge>} />
        <div className="px-5 py-6 text-[12px] text-muted">Ask a workspace administrator to create accounts or reset passwords.</div>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader
          title="User accounts"
          subtitle="Server-enforced roles. Deactivating or resetting a password revokes existing sessions."
          action={<Button size="sm" variant="primary" icon="userPlus" onClick={() => setCreateOpen(true)}>Add user</Button>}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="border-b border-line bg-raised/40 text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
                <th className="px-5 py-2.5">User</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Last sign-in</th>
                <th className="px-5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {state.users.map((user) => {
                const isSelf = user.id === currentUser.id;
                return (
                  <tr key={user.id} className="border-b border-line/70 last:border-0">
                    <td className="px-5 py-3">
                      <div className="text-[12px] font-semibold text-ink">{user.name}{isSelf && <span className="ml-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-brand">You</span>}</div>
                      <div className="text-[10.5px] text-muted">{user.email}</div>
                    </td>
                    <td className="px-3 py-3">
                      <Select
                        value={user.role}
                        onChange={(event) => {
                          const role = event.target.value as Role;
                          void updateUser(user.id, role === "Client" ? { role } : { role, clientId: null });
                        }}
                        className="h-8 min-w-[120px] text-[11px]"
                        aria-label={`Role for ${user.name}`}
                      >
                        {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                      </Select>
                      {user.role === "Client" && (
                        <Select
                          value={user.clientId ?? ""}
                          onChange={(event) => void updateUser(user.id, { clientId: event.target.value || null })}
                          className="mt-1.5 h-8 min-w-[120px] text-[11px]"
                          aria-label={`Client company for ${user.name}`}
                        >
                          <option value="">No client linked</option>
                          {state.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
                        </Select>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {user.active ? <Badge tone="good" dot>Active</Badge> : <Badge tone="neutral">Disabled</Badge>}
                    </td>
                    <td className="px-3 py-3 text-[10.5px] text-muted">
                      {user.lastLoginAt ? fmtDateTime(user.lastLoginAt) : "Never"}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button size="sm" variant="secondary" icon="key" onClick={() => setPasswordUser({ id: user.id, name: user.name })}>Reset password</Button>
                        <Button
                          size="sm"
                          variant={user.active ? "ghost" : "secondary"}
                          icon={user.active ? "pause" : "check"}
                          disabled={isSelf}
                          onClick={() => void updateUser(user.id, { active: !user.active })}
                        >
                          {user.active ? "Disable" : "Enable"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {state.users.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-[12px] text-muted">No user accounts found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-start gap-2 border-t border-line px-5 py-3 text-[10.5px] leading-relaxed text-muted">
          <Icon name="shieldCheck" size={14} className="mt-0.5 shrink-0 text-brand" />
          <span>At least one active administrator must remain. Password hashes are never exported or exposed through the API.</span>
        </div>
      </Card>

      {createOpen && <NewUserModal open onClose={() => setCreateOpen(false)} />}
      {passwordUser && <PasswordModal userId={passwordUser.id} name={passwordUser.name} onClose={() => setPasswordUser(null)} />}
    </>
  );
}
