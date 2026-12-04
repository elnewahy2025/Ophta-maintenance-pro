import type { AppNotification, AppState, SessionUser } from "../types";
import { getDb } from "./db";
import { listAudit } from "./audit";
import { entityConfigs, listEntities } from "./entities";
import { getSettings } from "./settings";
import { listUsers } from "./users";

export function listNotifications(userId: string): AppNotification[] {
  const rows = getDb()
    .prepare(
      `SELECT n.id, n.title, n.detail, n.at, n.type, n.href,
              CASE WHEN r.notification_id IS NULL THEN 0 ELSE 1 END AS read
       FROM notifications n
       LEFT JOIN notification_reads r ON r.notification_id = n.id AND r.user_id = ?
       ORDER BY n.at DESC`
    )
    .all(userId) as (Omit<AppNotification, "read"> & { read: number })[];
  return rows.map((row) => ({ ...row, read: Boolean(row.read) }));
}

export function markNotificationRead(userId: string, id: string): void {
  getDb()
    .prepare(
      `INSERT INTO notification_reads (user_id, notification_id, read_at)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id, notification_id) DO UPDATE SET read_at = excluded.read_at`
    )
    .run(userId, id, new Date().toISOString());
}

export function markAllNotificationsRead(userId: string): void {
  const now = new Date().toISOString();
  const rows = getDb().prepare("SELECT id FROM notifications").all() as { id: string }[];
  const insert = getDb().prepare(
    `INSERT INTO notification_reads (user_id, notification_id, read_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id, notification_id) DO UPDATE SET read_at = excluded.read_at`
  );
  const run = getDb().transaction(() => {
    for (const row of rows) insert.run(userId, row.id, now);
  });
  run();
}

export function createNotification(input: {
  title: string;
  detail: string;
  type: AppNotification["type"];
  href?: string;
}): void {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO notifications (id, title, detail, at, type, href, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      `NT-${crypto.randomUUID()}`,
      input.title.slice(0, 200),
      input.detail.slice(0, 1000),
      now,
      input.type,
      input.href ?? null,
      now
    );
}

export function getAppState(user: SessionUser): AppState {
  return {
    users: user.role === "Admin" ? listUsers() : [],
    sites: listEntities(entityConfigs.sites),
    devices: listEntities(entityConfigs.devices),
    workOrders: listEntities(entityConfigs.workOrders),
    pms: listEntities(entityConfigs.pms),
    calibrations: listEntities(entityConfigs.calibrations),
    parts: listEntities(entityConfigs.parts),
    vendors: listEntities(entityConfigs.vendors),
    contracts: listEntities(entityConfigs.contracts),
    tickets: listEntities(entityConfigs.tickets),
    team: listEntities(entityConfigs.team),
    compliance: listEntities(entityConfigs.compliance),
    audit: listAudit(1000),
    notifications: listNotifications(user.id),
    settings: getSettings(user.id)
  };
}
