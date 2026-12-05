import { randomUUID } from "node:crypto";
import type { ComplianceDoc, Device, PMSchedule, Role, Ticket, WorkOrder } from "../types";
import { appendAudit } from "./audit";
import type { AuthContext } from "./auth";
import { hashPassword } from "./password";
import { getDb, writeTransaction } from "./db";
import {
  deleteEntity,
  entityConfigs,
  findEntity,
  insertEntity,
  nextSequenceId,
  updateEntity
} from "./entities";
import { AppError } from "./errors";
import { createNotification } from "./state";
import { pickOrg, updateOrganizationSettings } from "./settings";
import { resetOperationalData } from "./seed";
import { findUserByEmail, findUserById, guardUserChange, insertUser, setUserPassword, updateUserRecord } from "./users";
import { updatePreferences } from "./users";
import type { Command } from "./schema";

const TECH: Role[] = ["Admin", "Manager", "Technician"];
const MANAGER: Role[] = ["Admin", "Manager"];
const ADMIN: Role[] = ["Admin"];

type CommandMeta = { ip?: string | null; userAgent?: string | null };

function requireRole(context: AuthContext, roles: Role[]): void {
  if (!roles.includes(context.user.role)) {
    throw new AppError(403, "forbidden", "Your role does not allow this action.");
  }
}

function requireNotClient(context: AuthContext): void {
  if (context.user.role === "Client") {
    throw new AppError(403, "forbidden", "Client portal accounts cannot perform this action.");
  }
}

function audit(
  context: AuthContext,
  meta: CommandMeta,
  action: string,
  target: string,
  detail: string,
  type: "create" | "update" | "complete" | "delete" | "login" | "export" | "approve"
): void {
  appendAudit({
    actor: context.user.name,
    actorUserId: context.user.id,
    action,
    target,
    detail,
    type,
    ip: meta.ip,
    userAgent: meta.userAgent
  });
}

function requireDevice(id: string) {
  const device = findEntity(entityConfigs.devices, id);
  if (!device) throw new AppError(400, "invalid_device", "The selected device does not exist.");
  return device;
}

function requireTeamMember(id: string) {
  const member = findEntity(entityConfigs.team, id);
  if (!member) throw new AppError(400, "invalid_assignee", "The selected team member does not exist.");
  return member;
}

function dateOffset(days: number): string {
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function addMonths(date: Date, months: number): Date {
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

function frequencyMonths(freq: PMSchedule["frequency"]): number {
  switch (freq) {
    case "Monthly": return 1;
    case "Quarterly": return 3;
    case "Semi-annual": return 6;
    case "Annual": return 12;
    case "Biennial": return 24;
  }
}

function uniqueVendorId(): string {
  let id = "";
  do {
    id = `v-${randomUUID().slice(0, 8)}`;
  } while (findEntity(entityConfigs.vendors, id));
  return id;
}

export async function executeCommand(
  context: AuthContext,
  command: Command,
  meta: CommandMeta = {}
): Promise<{ resultId?: string }> {
  switch (command.type) {
    case "workOrder.create": {
      requireRole(context, TECH);
      const device = requireDevice(command.payload.deviceId);
      requireTeamMember(command.payload.assigneeId);
      const now = new Date().toISOString();
      let id = "";
      writeTransaction((db) => {
        id = nextSequenceId("WO-", "work_orders", 4046);
        const order = {
          ...command.payload,
          id,
          clientId: (command.payload.clientId != null ? command.payload.clientId : device.clientId != null ? device.clientId : undefined) as string | undefined,
          createdAt: command.payload.createdAt ?? now,
          completedAt: command.payload.completedAt ?? undefined,
          signedBy: command.payload.signedBy ?? undefined,
          sourceTicketId: command.payload.sourceTicketId ?? undefined
        } as WorkOrder;
        insertEntity(entityConfigs.workOrders, order, now);
        audit(context, meta, "Created work order", id, command.payload.title, "create");
        if (command.payload.priority === "Critical") {
          createNotification({
            title: `Critical work order ${id}`,
            detail: `${device.tag} · ${command.payload.title}`.slice(0, 500),
            type: "critical",
            href: `/work-orders/${id}`
          });
        }
      });
      return { resultId: id };
    }

    case "workOrder.update": {
      requireNotClient(context);
      requireRole(context, TECH);
      const existing = findEntity(entityConfigs.workOrders, command.id);
      if (!existing) throw new AppError(404, "not_found", "Work order not found.");
      if (command.patch.deviceId) requireDevice(command.patch.deviceId);
      if (command.patch.assigneeId) requireTeamMember(command.patch.assigneeId);
      writeTransaction(() => {
        if (!updateEntity(entityConfigs.workOrders, command.id, command.patch as Partial<WorkOrder>)) {
          throw new AppError(404, "not_found", "Work order not found.");
        }
        audit(context, meta, "Updated work order", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "workOrder.complete": {
      requireNotClient(context);
      requireRole(context, TECH);
      const existing = findEntity(entityConfigs.workOrders, command.id);
      if (!existing) throw new AppError(404, "not_found", "Work order not found.");
      if (existing.status === "Completed") return { resultId: command.id };
      const signedBy = command.signedBy?.trim() || context.user.name;
      writeTransaction((db) => {
        const now = new Date().toISOString();
        updateEntity(entityConfigs.workOrders, command.id, {
          status: "Completed",
          completedAt: now,
          signedBy
        });
        const remainingCritical = db
          .prepare(
            `SELECT COUNT(*) AS count FROM work_orders
             WHERE device_id = ? AND id <> ? AND priority = 'Critical'
               AND status NOT IN ('Completed', 'Cancelled')`
          )
          .get(existing.deviceId, command.id) as { count: number };
        const device = findEntity(entityConfigs.devices, existing.deviceId);
        if (device && device.status !== "Retired") {
          const patch: Partial<Device> = {
            status: Number(remainingCritical.count) === 0 ? "Operational" : device.status
          };
          if (existing.type === "Preventive") {
            patch.lastPm = now.slice(0, 10);
          }
          updateEntity(entityConfigs.devices, device.id, patch);
        }
        if (existing.sourceTicketId) {
          updateEntity(entityConfigs.tickets, existing.sourceTicketId, { status: "Closed" });
        }
        audit(context, meta, "Completed work order", command.id, `Signed by ${signedBy}`, "complete");
        createNotification({
          title: `Work order ${command.id} completed`,
          detail: `${existing.title} · signed by ${signedBy}`.slice(0, 500),
          type: "success",
          href: `/work-orders/${command.id}`
        });
      });
      return { resultId: command.id };
    }

    case "workOrder.delete": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      const existing = findEntity(entityConfigs.workOrders, command.id);
      if (!existing) throw new AppError(404, "not_found", "Work order not found.");
      writeTransaction((db) => {
        db.prepare("UPDATE tickets SET work_order_id = NULL WHERE work_order_id = ?").run(command.id);
        deleteEntity(entityConfigs.workOrders, command.id);
        audit(context, meta, "Deleted work order", command.id, existing.title, "delete");
      });
      return { resultId: command.id };
    }

    case "device.create": {
      requireNotClient(context);
      requireRole(context, TECH);
      const site = findEntity(entityConfigs.sites, command.payload.siteId);
      if (!site) throw new AppError(400, "invalid_site", "The selected site does not exist.");
      const vendor = findEntity(entityConfigs.vendors, command.payload.vendorId);
      if (!vendor) throw new AppError(400, "invalid_vendor", "The selected vendor does not exist.");
      if (command.payload.contractId && !findEntity(entityConfigs.contracts, command.payload.contractId)) {
        throw new AppError(400, "invalid_contract", "The selected contract does not exist.");
      }
      const now = new Date().toISOString();
      let id = "";
      let tag = "";
      writeTransaction(() => {
        id = nextSequenceId("AST-", "devices", 1018);
        const number = id.split("-")[1];
        const prefix = command.payload.category.split(" ")[0].slice(0, 3).toUpperCase() || "DEV";
        tag = `${prefix}-${number}`;
        insertEntity(
          entityConfigs.devices,
          {
            ...command.payload,
            id,
            tag,
            clientId: (command.payload.clientId != null ? command.payload.clientId : undefined) as string | undefined,
            lastPm: command.payload.lastPm ?? null,
            contractId: command.payload.contractId ?? undefined
          } as Device,
          now
        );
        audit(context, meta, "Added asset", id, `${command.payload.manufacturer} ${command.payload.model}`, "create");
      });
      return { resultId: id };
    }

    case "device.update": {
      requireNotClient(context);
      requireRole(context, TECH);
      const existing = findEntity(entityConfigs.devices, command.id);
      if (!existing) throw new AppError(404, "not_found", "Asset not found.");
      if (command.patch.siteId && !findEntity(entityConfigs.sites, command.patch.siteId)) {
        throw new AppError(400, "invalid_site", "The selected site does not exist.");
      }
      if (command.patch.vendorId && !findEntity(entityConfigs.vendors, command.patch.vendorId)) {
        throw new AppError(400, "invalid_vendor", "The selected vendor does not exist.");
      }
      writeTransaction(() => {
        updateEntity(entityConfigs.devices, command.id, command.patch as Partial<Device>);
        audit(context, meta, "Updated asset", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "pm.create": {
      requireNotClient(context);
      requireRole(context, TECH);
      requireDevice(command.payload.deviceId);
      requireTeamMember(command.payload.assigneeId);
      const now = new Date().toISOString();
      let id = "";
      writeTransaction(() => {
        id = nextSequenceId("PM-", "pms", 2012);
        insertEntity(
          entityConfigs.pms,
          {
            ...command.payload,
            id,
            meterInterval: command.payload.meterInterval ?? undefined
          },
          now
        );
        audit(context, meta, "Created PM schedule", id, command.payload.title, "create");
      });
      return { resultId: id };
    }

    case "pm.update": {
      requireNotClient(context);
      requireRole(context, TECH);
      if (!findEntity(entityConfigs.pms, command.id)) throw new AppError(404, "not_found", "PM schedule not found.");
      if (command.patch.deviceId) requireDevice(command.patch.deviceId);
      if (command.patch.assigneeId) requireTeamMember(command.patch.assigneeId);
      writeTransaction(() => {
        updateEntity(entityConfigs.pms, command.id, command.patch as Partial<PMSchedule>);
        audit(context, meta, "Updated PM schedule", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "pm.complete": {
      requireNotClient(context);
      requireRole(context, TECH);
      const pm = findEntity(entityConfigs.pms, command.id);
      if (!pm) throw new AppError(404, "not_found", "PM schedule not found.");
      const device = requireDevice(pm.deviceId);
      const now = new Date();
      const next = addMonths(now, frequencyMonths(pm.frequency));
      const nextDate = next.toISOString().slice(0, 10);
      let workOrderId = "";
      writeTransaction(() => {
        workOrderId = nextSequenceId("WO-", "work_orders", 4046);
        const order: WorkOrder = {
          id: workOrderId,
          title: `${pm.title} — completed`,
          type: "Preventive",
          deviceId: pm.deviceId,
          priority: device.criticality === "High" ? "High" : "Medium",
          status: "Completed",
          assigneeId: pm.assigneeId,
          createdAt: now.toISOString(),
          dueAt: dateOffset(0),
          completedAt: now.toISOString(),
          description: `Preventive maintenance completed from schedule ${pm.id}.`,
          checklist: pm.checklist.map((label, index) => ({ id: `c${index + 1}`, label, done: true })),
          parts: [],
          laborHours: pm.estimatedHours,
          cost: 0,
          downtimeHours: 1,
          slaHours: 24,
          signedBy: context.user.name
        };
        insertEntity(entityConfigs.workOrders, order, now.toISOString());
        updateEntity(entityConfigs.pms, pm.id, { lastDone: dateOffset(0), nextDue: nextDate });
        updateEntity(entityConfigs.devices, device.id, { lastPm: dateOffset(0), nextPm: nextDate });
        audit(context, meta, "Completed PM", pm.id, pm.title, "complete");
        createNotification({
          title: "Preventive maintenance completed",
          detail: `${pm.title} · next due ${nextDate}`.slice(0, 500),
          type: "success",
          href: "/preventive"
        });
      });
      return { resultId: workOrderId };
    }

    case "pm.dispatch": {
      requireNotClient(context);
      requireRole(context, TECH);
      const pm = findEntity(entityConfigs.pms, command.id);
      if (!pm) throw new AppError(404, "not_found", "PM schedule not found.");
      const device = requireDevice(pm.deviceId);
      const existing = getDb()
        .prepare(
          `SELECT id FROM work_orders
           WHERE device_id = ? AND type = 'Preventive'
             AND status NOT IN ('Completed', 'Cancelled')
             AND title LIKE ?
           LIMIT 1`
        )
        .get(pm.deviceId, `%${pm.title.slice(0, 12)}%`) as { id: string } | undefined;
      if (existing) return { resultId: existing.id };
      const now = new Date().toISOString();
      let workOrderId = "";
      writeTransaction(() => {
        workOrderId = nextSequenceId("WO-", "work_orders", 4046);
        const order: WorkOrder = {
          id: workOrderId,
          title: pm.title,
          type: "Preventive",
          deviceId: pm.deviceId,
          priority: device.criticality === "High" ? "High" : "Medium",
          status: "Open",
          assigneeId: pm.assigneeId,
          createdAt: now,
          dueAt: pm.nextDue,
          description: `Generated from PM schedule ${pm.id}. ${pm.checklist.join("; ")}`.slice(0, 8000),
          checklist: pm.checklist.map((label, index) => ({ id: `c${index + 1}`, label, done: false })),
          parts: [],
          laborHours: 0,
          cost: 0,
          downtimeHours: 0,
          slaHours: 24
        };
        insertEntity(entityConfigs.workOrders, order, now);
        audit(context, meta, "Generated PM work order", workOrderId, pm.title, "create");
      });
      return { resultId: workOrderId };
    }

    case "calibration.create": {
      requireNotClient(context);
      requireRole(context, TECH);
      requireDevice(command.payload.deviceId);
      const now = new Date().toISOString();
      let id = "";
      writeTransaction(() => {
        id = nextSequenceId("CAL-", "calibrations", 511);
        insertEntity(entityConfigs.calibrations, { ...command.payload, id }, now);
        audit(context, meta, "Recorded calibration", command.payload.deviceId, `${command.payload.standard} — ${command.payload.result}`, "create");
      });
      return { resultId: id };
    }

    case "part.create": {
      requireNotClient(context);
      requireRole(context, TECH);
      if (!findEntity(entityConfigs.vendors, command.payload.supplierId)) {
        throw new AppError(400, "invalid_supplier", "The selected supplier does not exist.");
      }
      const existingSku = getDb()
        .prepare("SELECT id FROM parts WHERE sku = ? COLLATE NOCASE")
        .get(command.payload.sku);
      if (existingSku) throw new AppError(409, "duplicate_sku", "A part with this SKU already exists.");
      const now = new Date().toISOString();
      let id = "";
      writeTransaction(() => {
        id = nextSequenceId("PT-", "parts", 1016);
        insertEntity(entityConfigs.parts, { ...command.payload, id }, now);
        audit(context, meta, "Created part", id, command.payload.name, "create");
      });
      return { resultId: id };
    }

    case "part.adjustStock": {
      requireNotClient(context);
      requireRole(context, TECH);
      const part = findEntity(entityConfigs.parts, command.id);
      if (!part) throw new AppError(404, "not_found", "Part not found.");
      const nextStock = Math.max(0, part.stock + command.delta);
      writeTransaction(() => {
        updateEntity(entityConfigs.parts, part.id, { stock: nextStock });
        audit(context, meta, "Adjusted stock", part.id, `${command.delta > 0 ? "+" : ""}${command.delta} units`, "update");
        if (nextStock < part.min) {
          createNotification({
            title: `Low stock: ${part.name}`,
            detail: `${nextStock} ${part.unit} remaining, minimum is ${part.min}.`.slice(0, 500),
            type: "warning",
            href: "/inventory"
          });
        }
      });
      return { resultId: part.id };
    }

    case "part.receiveStock": {
      requireNotClient(context);
      requireRole(context, TECH);
      const part = findEntity(entityConfigs.parts, command.id);
      if (!part) throw new AppError(404, "not_found", "Part not found.");
      writeTransaction(() => {
        updateEntity(entityConfigs.parts, part.id, { stock: part.stock + part.reorderQty });
        audit(context, meta, "Received purchase order", part.id, `${part.reorderQty} × ${part.name}`, "update");
      });
      return { resultId: part.id };
    }

    case "ticket.create": {
      requireRole(context, TECH);
      const device = requireDevice(command.payload.deviceId);
      const now = new Date().toISOString();
      let id = "";
      writeTransaction(() => {
        id = nextSequenceId("TK-", "tickets", 3307);
        insertEntity(
          entityConfigs.tickets,
          {
            ...command.payload,
            id,
            clientId: ((command.payload as any).clientId != null ? (command.payload as any).clientId : device.clientId != null ? device.clientId : undefined) as string | undefined,
            createdAt: command.payload.createdAt ?? now,
            workOrderId: command.payload.workOrderId ?? undefined
          } as Ticket,
          now
        );
        audit(context, meta, "Reported fault", id, command.payload.issue.slice(0, 200), "create");
        if (command.payload.severity === "Critical") {
          createNotification({
            title: `Critical fault reported · ${id}`,
            detail: `${device.tag} · ${command.payload.issue}`.slice(0, 500),
            type: "critical",
            href: "/faults"
          });
        }
      });
      return { resultId: id };
    }

    case "ticket.update": {
      requireNotClient(context);
      requireRole(context, TECH);
      if (!findEntity(entityConfigs.tickets, command.id)) throw new AppError(404, "not_found", "Fault report not found.");
      writeTransaction(() => {
        updateEntity(entityConfigs.tickets, command.id, command.patch as Partial<Ticket>);
        audit(context, meta, "Updated fault report", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "ticket.convert": {
      requireNotClient(context);
      requireRole(context, TECH);
      const ticket = findEntity(entityConfigs.tickets, command.id);
      if (!ticket) throw new AppError(404, "not_found", "Fault report not found.");
      if (ticket.workOrderId && findEntity(entityConfigs.workOrders, ticket.workOrderId)) {
        return { resultId: ticket.workOrderId };
      }
      requireDevice(ticket.deviceId);
      const preferred = findEntity(entityConfigs.team, "TM-02");
      const fallbackTeam = getDb().prepare("SELECT id FROM team_members ORDER BY name LIMIT 1").get() as
        | { id: string }
        | undefined;
      const assigneeId = preferred?.id ?? fallbackTeam?.id;
      if (!assigneeId) throw new AppError(409, "no_team", "Add a team member before dispatching work.");
      const now = new Date().toISOString();
      const dueAt = dateOffset(ticket.severity === "Critical" ? 0 : ticket.severity === "High" ? 1 : 3);
      let workOrderId = "";
      writeTransaction(() => {
        workOrderId = nextSequenceId("WO-", "work_orders", 4046);
        const order: WorkOrder = {
          id: workOrderId,
          title: ticket.issue.slice(0, 70),
          type: "Corrective",
          deviceId: ticket.deviceId,
          priority: ticket.severity,
          status: "Open",
          assigneeId,
          createdAt: now,
          dueAt,
          description: ticket.issue,
          checklist: [
            { id: "c1", label: "Reproduce and confirm fault", done: false },
            { id: "c2", label: "Identify root cause", done: false },
            { id: "c3", label: "Repair and verify", done: false },
            { id: "c4", label: "Service sign-off", done: false }
          ],
          parts: [],
          laborHours: 0,
          cost: 0,
          downtimeHours: 0,
          slaHours: ticket.severity === "Critical" ? 4 : ticket.severity === "High" ? 8 : 48,
          sourceTicketId: ticket.id
        };
        insertEntity(entityConfigs.workOrders, order, now);
        updateEntity(entityConfigs.tickets, ticket.id, { status: "Converted", workOrderId });
        audit(context, meta, "Converted fault to work order", workOrderId, ticket.issue.slice(0, 200), "create");
      });
      return { resultId: workOrderId };
    }

    case "compliance.create": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      if (command.payload.linkedDeviceId) requireDevice(command.payload.linkedDeviceId);
      const now = new Date().toISOString();
      let id = "";
      writeTransaction(() => {
        id = nextSequenceId("DOC-", "compliance_docs", 112);
        insertEntity(
          entityConfigs.compliance,
          {
            ...command.payload,
            id,
            expiry: command.payload.expiry ?? null,
            linkedDeviceId: command.payload.linkedDeviceId ?? undefined
          },
          now
        );
        audit(context, meta, "Added compliance document", id, command.payload.name, "create");
      });
      return { resultId: id };
    }

    case "compliance.update": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      if (!findEntity(entityConfigs.compliance, command.id)) throw new AppError(404, "not_found", "Compliance document not found.");
      if (command.patch.linkedDeviceId) requireDevice(command.patch.linkedDeviceId);
      writeTransaction(() => {
        updateEntity(entityConfigs.compliance, command.id, command.patch as Partial<ComplianceDoc>);
        audit(context, meta, "Updated compliance document", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "vendor.create": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      const now = new Date().toISOString();
      let id = "";
      writeTransaction(() => {
        id = uniqueVendorId();
        insertEntity(entityConfigs.vendors, { ...command.payload, id }, now);
        audit(context, meta, "Added vendor", id, command.payload.name, "create");
      });
      return { resultId: id };
    }

    case "vendor.update": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      if (!findEntity(entityConfigs.vendors, command.id)) throw new AppError(404, "not_found", "Vendor not found.");
      writeTransaction(() => {
        updateEntity(entityConfigs.vendors, command.id, command.patch);
        audit(context, meta, "Updated vendor", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "contract.create": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      if (!findEntity(entityConfigs.vendors, command.payload.vendorId)) {
        throw new AppError(400, "invalid_vendor", "The selected vendor does not exist.");
      }
      const now = new Date().toISOString();
      let id = "";
      writeTransaction(() => {
        id = nextSequenceId("CT-", "contracts", 2047);
        insertEntity(entityConfigs.contracts, { ...command.payload, id }, now);
        audit(context, meta, "Created contract", id, command.payload.title, "create");
      });
      return { resultId: id };
    }

    case "contract.update": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      if (!findEntity(entityConfigs.contracts, command.id)) throw new AppError(404, "not_found", "Contract not found.");
      if (command.patch.vendorId && !findEntity(entityConfigs.vendors, command.patch.vendorId)) {
        throw new AppError(400, "invalid_vendor", "The selected vendor does not exist.");
      }
      writeTransaction(() => {
        updateEntity(entityConfigs.contracts, command.id, command.patch);
        audit(context, meta, "Updated contract", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "team.create": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      const now = new Date().toISOString();
      let id = "";
      writeTransaction(() => {
        id = nextSequenceId("TM-", "team_members", 6, 2);
        insertEntity(entityConfigs.team, { ...command.payload, id }, now);
        audit(context, meta, "Added team member", id, command.payload.name, "create");
      });
      return { resultId: id };
    }

    case "team.update": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      if (!findEntity(entityConfigs.team, command.id)) throw new AppError(404, "not_found", "Team member not found.");
      writeTransaction(() => {
        updateEntity(entityConfigs.team, command.id, command.patch);
        audit(context, meta, "Updated team member", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "notification.read": {
      const exists = getDb().prepare("SELECT 1 FROM notifications WHERE id = ?").get(command.id);
      if (!exists) throw new AppError(404, "not_found", "Notification not found.");
      getDb()
        .prepare(
          `INSERT INTO notification_reads (user_id, notification_id, read_at)
           VALUES (?, ?, ?)
           ON CONFLICT(user_id, notification_id) DO UPDATE SET read_at = excluded.read_at`
        )
        .run(context.user.id, command.id, new Date().toISOString());
      return { resultId: command.id };
    }

    case "notification.readAll": {
      const { markAllNotificationsRead } = await import("./state");
      markAllNotificationsRead(context.user.id);
      return {};
    }

    case "settings.update": {
      requireNotClient(context);
      const personal = {
        theme: command.patch.theme,
        compact: command.patch.compact,
        activeSite: command.patch.activeSite,
        defaultWorkOrderView: command.patch.defaultWorkOrderView
      };
      const org = pickOrg(command.patch);
      if (Object.keys(org).length > 0) requireRole(context, MANAGER);
      if (command.patch.activeSite) {
        if (
          command.patch.activeSite !== "all" &&
          !findEntity(entityConfigs.sites, command.patch.activeSite)
        ) {
          throw new AppError(400, "invalid_site", "The selected site does not exist.");
        }
      }
      writeTransaction(() => {
        const prefs = Object.fromEntries(
          Object.entries(personal).filter(([, value]) => value !== undefined)
        );
        if (Object.keys(prefs).length > 0) {
          updatePreferences(context.user.id, prefs);
        }
        if (Object.keys(org).length > 0) updateOrganizationSettings(org);
        audit(context, meta, "Updated settings", "workspace", Object.keys(command.patch).join(", "), "update");
      });
      return {};
    }

    case "user.create": {
      requireNotClient(context);
      requireRole(context, ADMIN);
      if (findUserByEmail(command.payload.email)) {
        throw new AppError(409, "duplicate_email", "A user with this email already exists.");
      }
      if (command.payload.teamMemberId && !findEntity(entityConfigs.team, command.payload.teamMemberId)) {
        throw new AppError(400, "invalid_team_member", "The selected team member does not exist.");
      }
      if (command.payload.clientId && !findEntity(entityConfigs.clients, command.payload.clientId)) {
        throw new AppError(400, "invalid_client", "The selected client does not exist.");
      }
      const passwordHash = await hashPassword(command.payload.password);
      let id = "";
      writeTransaction(() => {
        id = insertUser({
          name: command.payload.name,
          email: command.payload.email,
          role: command.payload.role,
          passwordHash,
          teamMemberId: command.payload.teamMemberId ?? null,
          clientId: command.payload.clientId ?? null
        });
        audit(context, meta, "Created user", id, `${command.payload.email} · ${command.payload.role}`, "create");
      });
      return { resultId: id };
    }

    case "user.update": {
      requireNotClient(context);
      requireRole(context, ADMIN);
      const target = findUserById(command.id);
      if (!target) throw new AppError(404, "not_found", "User not found.");
      if (command.id === context.user.id && command.patch.active === false) {
        throw new AppError(409, "self_deactivate", "You cannot deactivate your own account.");
      }
      if (command.patch.teamMemberId && !findEntity(entityConfigs.team, command.patch.teamMemberId)) {
        throw new AppError(400, "invalid_team_member", "The selected team member does not exist.");
      }
      if (command.patch.clientId && !findEntity(entityConfigs.clients, command.patch.clientId)) {
        throw new AppError(400, "invalid_client", "The selected client does not exist.");
      }
      guardUserChange(command.id, command.patch.role, command.patch.active);
      writeTransaction(() => {
        updateUserRecord(command.id, {
          name: command.patch.name,
          role: command.patch.role,
          active: command.patch.active,
          teamMemberId: command.patch.teamMemberId,
          clientId: command.patch.clientId
        });
        audit(context, meta, "Updated user", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "user.password": {
      requireNotClient(context);
      requireRole(context, ADMIN);
      if (!findUserById(command.id)) throw new AppError(404, "not_found", "User not found.");
      const passwordHash = await hashPassword(command.password);
      writeTransaction(() => {
        setUserPassword(command.id, passwordHash);
        audit(context, meta, "Reset user password", command.id, "Administrative password reset", "update");
      });
      return { resultId: command.id };
    }

    case "client.create": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      const now = new Date().toISOString();
      let id = "";
      writeTransaction(() => {
        id = nextSequenceId("CL-", "clients", 200);
        insertEntity(entityConfigs.clients, { id, ...command.payload }, now);
        audit(context, meta, "Created client", id, command.payload.name, "create");
      });
      return { resultId: id };
    }

    case "client.update": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      if (!findEntity(entityConfigs.clients, command.id)) throw new AppError(404, "not_found", "Client not found.");
      writeTransaction(() => {
        updateEntity(entityConfigs.clients, command.id, command.patch as any);
        audit(context, meta, "Updated client", command.id, Object.keys(command.patch).join(", "), "update");
      });
      return { resultId: command.id };
    }

    case "client.delete": {
      requireNotClient(context);
      requireRole(context, MANAGER);
      const existing = findEntity(entityConfigs.clients, command.id);
      if (!existing) throw new AppError(404, "not_found", "Client not found.");
      writeTransaction((db) => {
        db.prepare("UPDATE devices SET client_id = NULL WHERE client_id = ?").run(command.id);
        db.prepare("UPDATE work_orders SET client_id = NULL WHERE client_id = ?").run(command.id);
        db.prepare("UPDATE tickets SET client_id = NULL WHERE client_id = ?").run(command.id);
        db.prepare("UPDATE users SET client_id = NULL WHERE client_id = ?").run(command.id);
        deleteEntity(entityConfigs.clients, command.id);
        audit(context, meta, "Deleted client", command.id, existing.name, "delete");
      });
      return { resultId: command.id };
    }

    case "admin.reset": {
      requireNotClient(context);
      requireRole(context, ADMIN);
      resetOperationalData();
      writeTransaction(() => {
        audit(context, meta, "Restored sample data", "workspace", "Operational records replaced with sample dataset", "delete");
      });
      return {};
    }

    default: {
      const exhaustive: never = command;
      throw new AppError(400, "unknown_command", `Unsupported command: ${JSON.stringify(exhaustive)}`);
    }
  }
}
