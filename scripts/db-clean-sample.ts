/**
 * Clears sample operational data so the workspace starts clean while keeping
 * the administrator account, organization settings, sites and the staff team.
 *
 * Kept: users with the Admin role, app_settings (including simple_mode),
 * sites, team_members, vendors, parts, contracts, schema_migrations.
 *
 * Cleared: tickets + messages + attachments, work orders, PM schedules,
 * calibrations, compliance documents, devices, clients, non-admin users and
 * their sessions, notifications and login attempts.
 *
 * Usage: pnpm db:clean-sample
 */
import { appendAudit } from "../lib/server/audit";
import { closeDb, getDb } from "../lib/server/db";

type Counts = Record<string, number>;

function count(table: string): number {
  return Number((getDb().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n);
}

function main() {
  const db = getDb();
  const before: Counts = {};
  const after: Counts = {};
  const tables = [
    "ticket_attachments",
    "ticket_messages",
    "tickets",
    "work_orders",
    "pms",
    "calibrations",
    "compliance_docs",
    "devices",
    "clients",
    "users",
    "sessions",
    "notifications",
    "notification_reads",
    "login_attempts"
  ];
  for (const table of tables) before[table] = count(table);

  const admin = db
    .prepare("SELECT id FROM users WHERE role = 'Admin' ORDER BY created_at LIMIT 1")
    .get() as { id: string } | undefined;
  if (!admin) {
    throw new Error("No Admin user found; refusing to clear data. Create the administrator account first.");
  }

  const run = db.transaction(() => {
    // Child rows first. ON DELETE CASCADE covers most, but be explicit so the
    // script is safe with or without foreign-key enforcement.
    db.prepare("DELETE FROM ticket_attachments").run();
    db.prepare("DELETE FROM ticket_messages").run();
    db.prepare("DELETE FROM tickets").run();
    db.prepare("DELETE FROM work_orders").run();
    db.prepare("DELETE FROM pms").run();
    db.prepare("DELETE FROM calibrations").run();
    db.prepare("DELETE FROM compliance_docs").run();
    db.prepare("DELETE FROM devices").run();
    db.prepare("DELETE FROM clients").run();
    db.prepare("DELETE FROM sessions WHERE user_id <> ?").run(admin.id);
    db.prepare("DELETE FROM user_preferences WHERE user_id <> ?").run(admin.id);
    db.prepare("DELETE FROM users WHERE id <> ?").run(admin.id);
    db.prepare("DELETE FROM notification_reads").run();
    db.prepare("DELETE FROM notifications").run();
    db.prepare("DELETE FROM login_attempts").run();

    appendAudit({
      actor: "System",
      actorUserId: admin.id,
      action: "Cleared sample workspace data",
      target: "workspace",
      detail: "Removed sample clients, devices, tickets, work orders and PM schedules; kept the administrator, settings and sites.",
      type: "delete"
    });
  });
  run();

  for (const table of tables) after[table] = count(table);

  console.log("Sample data cleared.");
  for (const table of tables) {
    console.log(`  ${table}: ${before[table]} -> ${after[table]}`);
  }
  const settings = db
    .prepare("SELECT organization, simple_mode FROM app_settings WHERE id = 1")
    .get() as { organization: string; simple_mode: number } | undefined;
  const adminRow = db
    .prepare("SELECT email, role FROM users WHERE id = ?")
    .get(admin.id) as { email: string; role: string };
  console.log(`Kept administrator: ${adminRow.email} (${adminRow.role})`);
  if (settings) console.log(`Kept settings: ${settings.organization} (simple_mode=${settings.simple_mode})`);
  console.log(`Kept sites: ${count("sites")}, team members: ${count("team_members")}`);
}

try {
  main();
} finally {
  closeDb();
}
