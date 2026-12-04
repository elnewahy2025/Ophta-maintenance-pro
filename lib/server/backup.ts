import { getDb } from "./db";

const TABLES = [
  "sites",
  "vendors",
  "contracts",
  "team_members",
  "devices",
  "work_orders",
  "pms",
  "calibrations",
  "parts",
  "tickets",
  "compliance_docs",
  "notifications",
  "notification_reads",
  "audit_events",
  "app_settings",
  "user_preferences"
] as const;

export type WorkspaceExport = {
  version: 1;
  exportedAt: string;
  schemaVersion: string;
  tables: Record<string, unknown[]>;
  users: Record<string, unknown>[];
};

export function exportWorkspace(): WorkspaceExport {
  const db = getDb();
  const tables: Record<string, unknown[]> = {};
  for (const table of TABLES) {
    tables[table] = db.prepare(`SELECT * FROM ${table}`).all() as unknown[];
  }
  const users = (db
    .prepare(
      `SELECT id, email, name, role, team_member_id, active, created_at, updated_at, last_login_at
       FROM users ORDER BY created_at ASC`
    )
    .all() as Record<string, unknown>[]).map((row) => row);
  const migrations = db.prepare("SELECT id FROM schema_migrations ORDER BY id").all() as { id: string }[];
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    schemaVersion: migrations.map((row) => row.id).join(","),
    tables,
    users
  };
}
