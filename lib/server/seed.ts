import type { AppState } from "../types";
import { seedState } from "../seed";
import { appendAudit } from "./audit";
import { getDb } from "./db";
import { entityConfigs, insertMany } from "./entities";
import { ensureOrganizationSettings, hasOrganizationSettings } from "./settings";

const DELETE_ORDER = [
  "notification_reads",
  "notifications",
  "tickets",
  "work_orders",
  "pms",
  "calibrations",
  "compliance_docs",
  "devices",
  "contracts",
  "parts",
  "vendors",
  "sites",
  "team_members"
];

function emptyState(): AppState {
  return seedState;
}

export function seedOperationalData(options: { reset?: boolean; includeAudit?: boolean } = {}): void {
  const db = getDb();
  const state = emptyState();
  const links = options.reset
    ? (db
        .prepare("SELECT id, team_member_id FROM users WHERE team_member_id IS NOT NULL")
        .all() as { id: string; team_member_id: string }[])
    : [];
  const clientLinks = options.reset
    ? (db
        .prepare("SELECT id, client_id FROM users WHERE client_id IS NOT NULL")
        .all() as { id: string; client_id: string }[])
    : [];

  if (options.reset) {
    for (const table of DELETE_ORDER) {
      db.prepare(`DELETE FROM ${table}`).run();
    }
    // Keep client companies that a portal user still signs in with, and any
    // real client that is not part of the sample dataset.
    const linkedClientIds = new Set(clientLinks.map((link) => link.client_id));
    const removable = state.clients.map((client) => client.id).filter((id) => !linkedClientIds.has(id));
    if (removable.length > 0) {
      db.prepare(`DELETE FROM clients WHERE id IN (${removable.map(() => "?").join(", ")})`).run(...removable);
    }
  }

  const existingClientIds = new Set(
    (db.prepare("SELECT id FROM clients").all() as { id: string }[]).map((row) => row.id)
  );
  insertMany(entityConfigs.clients, state.clients.filter((client) => !existingClientIds.has(client.id)));
  insertMany(entityConfigs.sites, state.sites);
  insertMany(entityConfigs.vendors, state.vendors);
  insertMany(entityConfigs.contracts, state.contracts);
  insertMany(entityConfigs.team, state.team);
  insertMany(entityConfigs.devices, state.devices);
  insertMany(entityConfigs.workOrders, state.workOrders);
  insertMany(entityConfigs.pms, state.pms);
  insertMany(entityConfigs.calibrations, state.calibrations);
  insertMany(entityConfigs.parts, state.parts);
  insertMany(entityConfigs.tickets, state.tickets);
  insertMany(entityConfigs.compliance, state.compliance);

  const insertNotification = db.prepare(
    `INSERT INTO notifications (id, title, detail, at, type, href, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  for (const notification of state.notifications) {
    insertNotification.run(
      notification.id,
      notification.title,
      notification.detail,
      notification.at,
      notification.type,
      notification.href ?? null,
      notification.at
    );
  }

  if (!hasOrganizationSettings()) {
    ensureOrganizationSettings({
      ...state.settings,
      organization: "Optra Maintenance Services"
    });
  }

  if (links.length > 0) {
    const restore = db.prepare("UPDATE users SET team_member_id = ? WHERE id = ?");
    for (const link of links) {
      const exists = db.prepare("SELECT 1 FROM team_members WHERE id = ?").get(link.team_member_id);
      restore.run(exists ? link.team_member_id : null, link.id);
    }
  }

  if (clientLinks.length > 0) {
    const restoreClient = db.prepare("UPDATE users SET client_id = ? WHERE id = ?");
    for (const link of clientLinks) {
      const exists = db.prepare("SELECT 1 FROM clients WHERE id = ?").get(link.client_id);
      restoreClient.run(exists ? link.client_id : null, link.id);
    }
  }

  if (options.includeAudit !== false) {
    const count = db.prepare("SELECT COUNT(*) AS count FROM audit_events").get() as { count: number };
    if (Number(count.count) === 0) {
      const chronological = [...state.audit].reverse();
      for (const event of chronological) {
        appendAudit({
          actor: event.actor,
          action: event.action,
          target: event.target,
          detail: event.detail,
          type: event.type,
          at: event.at
        });
      }
    }
  }
}

export function isOperationalDataEmpty(): boolean {
  const row = getDb().prepare("SELECT COUNT(*) AS count FROM sites").get() as { count: number };
  return Number(row.count) === 0;
}

export function resetOperationalData(): void {
  seedOperationalData({ reset: true, includeAudit: false });
}
