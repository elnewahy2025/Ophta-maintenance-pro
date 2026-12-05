import { randomUUID } from "node:crypto";
import type { Role, UserSummary } from "../types";
import { getDb } from "./db";
import { AppError } from "./errors";

export type UserRecord = {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: Role;
  team_member_id: string | null;
  active: number;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
};

const USER_COLUMNS = `id, email, name, password_hash, role, team_member_id, client_id, active, created_at, updated_at, last_login_at`;

export function countUsers(): number {
  const row = getDb().prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  return Number(row.count);
}

export function findUserByEmail(email: string): UserRecord | null {
  return (
    (getDb()
      .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE email = ? COLLATE NOCASE`)
      .get(email) as UserRecord | undefined) ?? null
  );
}

export function findUserById(id: string): UserRecord | null {
  return (
    (getDb().prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`).get(id) as UserRecord | undefined) ??
    null
  );
}

export function listUsers(): UserSummary[] {
  const rows = getDb()
    .prepare(
      `SELECT id, name, email, role, team_member_id, client_id, active, last_login_at, created_at
       FROM users ORDER BY created_at ASC`
    )
    .all() as {
    id: string;
    name: string;
    email: string;
    role: Role;
    team_member_id: string | null;
    client_id: string | null;
    active: number;
    last_login_at: string | null;
    created_at: string;
  }[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    teamMemberId: row.team_member_id,
    clientId: row.client_id ?? null,
    active: Boolean(row.active),
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at
  }));
}

export function insertUser(input: {
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  teamMemberId?: string | null;
  clientId?: string | null;
}): string {
  const now = new Date().toISOString();
  const id = `USR-${randomUUID()}`;
  getDb()
    .prepare(
      `INSERT INTO users (id, email, name, password_hash, role, team_member_id, client_id, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    )
    .run(
      id,
      input.email.toLowerCase(),
      input.name,
      input.passwordHash,
      input.role,
      input.teamMemberId ?? null,
      input.clientId ?? null,
      now,
      now
    );
  getDb()
    .prepare(
      `INSERT INTO user_preferences (user_id, theme, compact, active_site, default_work_order_view, updated_at)
       VALUES (?, 'light', 0, 'all', 'list', ?)`
    )
    .run(id, now);
  return id;
}

export function activeAdminCount(): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'Admin' AND active = 1")
    .get() as { count: number };
  return Number(row.count);
}

export function guardUserChange(userId: string, nextRole?: Role, nextActive?: boolean): void {
  const user = findUserById(userId);
  if (!user) throw new AppError(404, "not_found", "User not found.");
  const losesAdmin = user.role === "Admin" && (nextRole !== undefined ? nextRole !== "Admin" : false);
  const deactivated = user.active === 1 && nextActive === false;
  if ((losesAdmin || deactivated) && activeAdminCount() <= 1) {
    throw new AppError(409, "last_admin", "At least one active administrator must remain.");
  }
}

export function updateUserRecord(
  userId: string,
  patch: {
    name?: string;
    role?: Role;
    active?: boolean;
    teamMemberId?: string | null;
    clientId?: string | null;
  }
): void {
  const columns: string[] = [];
  const values: unknown[] = [];
  if (patch.name !== undefined) {
    columns.push("name = ?");
    values.push(patch.name);
  }
  if (patch.role !== undefined) {
    columns.push("role = ?");
    values.push(patch.role);
  }
  if (patch.active !== undefined) {
    columns.push("active = ?");
    values.push(patch.active ? 1 : 0);
  }
  if (patch.teamMemberId !== undefined) {
    columns.push("team_member_id = ?");
    values.push(patch.teamMemberId);
  }
  if (patch.clientId !== undefined) {
    columns.push("client_id = ?");
    values.push(patch.clientId);
  }
  if (columns.length === 0) return;
  columns.push("updated_at = ?");
  values.push(new Date().toISOString(), userId);
  getDb().prepare(`UPDATE users SET ${columns.join(", ")} WHERE id = ?`).run(...values);
  if (patch.active === false) {
    getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  }
}

export function setUserPassword(userId: string, passwordHash: string): void {
  getDb()
    .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
    .run(passwordHash, new Date().toISOString(), userId);
  getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

export function touchLastLogin(userId: string): void {
  const now = new Date().toISOString();
  getDb().prepare("UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?").run(now, now, userId);
}

export type Preferences = {
  theme: "light" | "dark";
  compact: boolean;
  activeSite: string;
  defaultWorkOrderView: "list" | "board";
};

export function getPreferences(userId: string): Preferences {
  const row = getDb()
    .prepare(
      `SELECT theme, compact, active_site, default_work_order_view
       FROM user_preferences WHERE user_id = ?`
    )
    .get(userId) as
    | { theme: "light" | "dark"; compact: number; active_site: string; default_work_order_view: "list" | "board" }
    | undefined;
  return {
    theme: row?.theme ?? "light",
    compact: Boolean(row?.compact),
    activeSite: row?.active_site ?? "all",
    defaultWorkOrderView: row?.default_work_order_view ?? "list"
  };
}

export function updatePreferences(userId: string, patch: Partial<Preferences>): void {
  const current = getPreferences(userId);
  const next = { ...current, ...patch };
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO user_preferences (user_id, theme, compact, active_site, default_work_order_view, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         theme = excluded.theme,
         compact = excluded.compact,
         active_site = excluded.active_site,
         default_work_order_view = excluded.default_work_order_view,
         updated_at = excluded.updated_at`
    )
    .run(userId, next.theme, next.compact ? 1 : 0, next.activeSite, next.defaultWorkOrderView, now);
}

export function initialsFor(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
