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
  const clients = listEntities(entityConfigs.clients);
  const devices = listEntities(entityConfigs.devices);
  const workOrders = listEntities(entityConfigs.workOrders);
  const tickets = listEntities(entityConfigs.tickets);
  const pms = listEntities(entityConfigs.pms);
  const calibrations = listEntities(entityConfigs.calibrations);

  const isClient = user.role === "Client";
  const clientId = user.clientId ?? null;
  const scopedDevices = isClient ? devices.filter((d) => d.clientId === clientId) : devices;
  const deviceIds = new Set(scopedDevices.map((d) => d.id));
  const scopedWorkOrders = isClient ? workOrders.filter((w) => w.clientId === clientId || deviceIds.has(w.deviceId)) : workOrders;
  const scopedTickets = isClient
    ? tickets.filter((t) => t.clientId === clientId || (t.deviceId ? deviceIds.has(t.deviceId) : false))
    : tickets;
  const scopedPms = isClient ? pms.filter((p) => deviceIds.has(p.deviceId)) : pms;
  const scopedCalibrations = isClient ? calibrations.filter((c) => deviceIds.has(c.deviceId)) : calibrations;
  const scopedClients = isClient ? clients.filter((c) => c.id === clientId) : clients;

  const allTeam = listEntities(entityConfigs.team);
  const assignedTeamIds = new Set<string>();
  if (isClient) {
    scopedWorkOrders.forEach((order) => {
      if (order.assigneeId) assignedTeamIds.add(order.assigneeId);
    });
    scopedTickets.forEach((ticket) => {
      if (ticket.assigneeId) assignedTeamIds.add(ticket.assigneeId);
    });
  }
  const scopedTeam = isClient ? allTeam.filter((member) => assignedTeamIds.has(member.id)) : allTeam;

  return {
    users: user.role === "Admin" ? listUsers() : [],
    clients: scopedClients,
    sites: listEntities(entityConfigs.sites),
    devices: scopedDevices,
    workOrders: scopedWorkOrders,
    pms: scopedPms,
    calibrations: scopedCalibrations,
    parts: isClient ? [] : listEntities(entityConfigs.parts),
    vendors: isClient ? [] : listEntities(entityConfigs.vendors),
    contracts: isClient ? [] : listEntities(entityConfigs.contracts),
    tickets: scopedTickets,
    team: scopedTeam,
    compliance: isClient ? [] : listEntities(entityConfigs.compliance),
    audit: isClient ? [] : listAudit(150),
    notifications: listNotifications(user.id),
    settings: getSettings(user.id)
  };
}
