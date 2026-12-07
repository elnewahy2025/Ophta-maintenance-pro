import { randomUUID } from "node:crypto";
import type {
  ComplianceDoc,
  Device,
  PMSchedule,
  Role,
  Site,
  TeamMember,
  Ticket,
  Vendor,
  WorkOrder
} from "../types";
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
import { emailClientReply, emailNewTicket, emailStaffReply } from "./mail";
import {
  insertTicketAttachment,
  insertTicketMessage,
  requireTicket,
  ticketClientId
} from "./tickets";
import { clientDeviceCreateSchema, deviceCreateSchema, type Command } from "./schema";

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

function initialsFor(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "ST";
}

function ensureDefaultSite(): string {
  const existing = getDb().prepare("SELECT id FROM sites ORDER BY name LIMIT 1").get() as
    | { id: string }
    | undefined;
  if (existing) return existing.id;
  const site: Site = {
    id: "site-main",
    name: "Main Service Site",
    short: "Main",
    address: "",
    kind: "Workshop"
  };
  insertEntity(entityConfigs.sites, site);
  return site.id;
}

function ensureDefaultVendor(): string {
  const existing = getDb().prepare("SELECT id FROM vendors ORDER BY name LIMIT 1").get() as
    | { id: string }
    | undefined;
  if (existing) return existing.id;
  const vendor: Vendor = {
    id: "v-unassigned",
    name: "Unassigned vendor",
    type: "Service Provider",
    contact: "Unassigned",
    email: "vendor@example.local",
    phone: "",
    rating: 0,
    responseHours: 0,
    city: ""
  };
  insertEntity(entityConfigs.vendors, vendor);
  return vendor.id;
}

function ensureClientVendor(): string {
  const name = "Client supplied equipment";
  const existing = getDb().prepare("SELECT id FROM vendors WHERE name = ? LIMIT 1").get(name) as
    | { id: string }
    | undefined;
  if (existing) return existing.id;
  const vendor: Vendor = {
    id: uniqueVendorId(),
    name,
    type: "Service Provider",
    contact: "Registered through the client portal",
    email: "",
    phone: "",
    rating: 0,
    responseHours: 0,
    city: ""
  };
  insertEntity(entityConfigs.vendors, vendor);
  return vendor.id;
}

function ensureTeamMemberForUser(context: AuthContext, now: string): string {
  if (context.user.teamMemberId && findEntity(entityConfigs.team, context.user.teamMemberId)) {
    return context.user.teamMemberId;
  }
  const byEmail = getDb()
    .prepare("SELECT id FROM team_members WHERE email = ? COLLATE NOCASE LIMIT 1")
    .get(context.user.email) as { id: string } | undefined;
  if (byEmail) {
    updateUserRecord(context.user.id, { teamMemberId: byEmail.id });
    return byEmail.id;
  }
  const id = nextSequenceId("TM-", "team_members", 6, 2);
  const member: TeamMember = {
    id,
    name: context.user.name,
    initials: initialsFor(context.user.name),
    role: context.user.role,
    email: context.user.email,
    phone: "",
    specialties: [],
    certifications: [],
    activeJobs: 0,
    utilization: 0,
    status: "Available"
  };
  insertEntity(entityConfigs.team, member, now);
  updateUserRecord(context.user.id, { teamMemberId: id });
  return id;
}

function ensureDeviceForTicket(ticket: Ticket): Device {
  if (ticket.deviceId) return requireDevice(ticket.deviceId);

  // Clients often type the asset tag or serial into the free-text field. Match
  // their own equipment first so conversion never forks a duplicate asset.
  const needle = ticket.assetTag.trim();
  if (needle) {
    const select = `SELECT id FROM devices
       WHERE (tag = ? COLLATE NOCASE OR serial = ? COLLATE NOCASE)
         AND (? IS NULL OR client_id = ?)
       ORDER BY CASE WHEN client_id = ? THEN 0 ELSE 1 END
       LIMIT 1`;
    const row = getDb()
      .prepare(select)
      .get(needle, needle, ticket.clientId ?? null, ticket.clientId ?? null, ticket.clientId ?? null) as
      | { id: string }
      | undefined;
    if (row) return requireDevice(row.id);
  }

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const nextYear = new Date(now);
  nextYear.setUTCFullYear(nextYear.getUTCFullYear() + 1);
  const warranty = nextYear.toISOString().slice(0, 10);
  const id = nextSequenceId("AST-", "devices", 1018);
  const number = id.split("-")[1];
  const category = ticket.category || "General";
  const prefix = category.split(" ")[0].slice(0, 3).toUpperCase() || "EQP";
  const criticality =
    ticket.severity === "Critical" || ticket.severity === "High"
      ? "High"
      : ticket.severity === "Medium"
        ? "Medium"
        : "Low";
  const device: Device = {
    id,
    tag: `${prefix}-${number}`,
    name: ticket.equipmentName || ticket.title || `Equipment for ${ticket.id}`,
    manufacturer: "To be confirmed",
    model: "To be confirmed",
    serial: ticket.assetTag || "Not recorded",
    category,
    siteId: ensureDefaultSite(),
    department: ticket.location || "Unassigned",
    status: "Operational",
    criticality,
    purchaseDate: today,
    warrantyEnd: warranty,
    amcEnd: warranty,
    lastPm: null,
    nextPm: warranty,
    usageHours: 0,
    purchaseValue: 0,
    vendorId: ensureDefaultVendor(),
    clientId: ticket.clientId ?? undefined,
    notes: `Created automatically from ticket ${ticket.id}.`,
    firmware: "n/a"
  };
  insertEntity(entityConfigs.devices, device);
  return device;
}

function validPhotoDataUrl(value: string): boolean {
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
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
      if (context.user.role === "Client") {
        const clientId = context.user.clientId;
        if (!clientId || !findEntity(entityConfigs.clients, clientId)) {
          throw new AppError(403, "no_client", "This account is not linked to a client company.");
        }
        const parsed = clientDeviceCreateSchema.safeParse(command.payload);
        if (!parsed.success) {
          throw new AppError(400, "invalid_device", "Check the equipment details and try again.", parsed.error.flatten());
        }
        const payload = parsed.data;
        const now = new Date().toISOString();
        let id = "";
        let tag = "";
        writeTransaction(() => {
          id = nextSequenceId("AST-", "devices", 1018);
          const number = id.split("-")[1];
          const prefix = payload.category.split(" ")[0].slice(0, 3).toUpperCase() || "DEV";
          tag = `${prefix}-${number}`;
          insertEntity(
            entityConfigs.devices,
            {
              id,
              tag,
              name: payload.name,
              manufacturer: payload.manufacturer,
              model: payload.model,
              serial: payload.serial,
              category: payload.category,
              siteId: ensureDefaultSite(),
              department: payload.location,
              status: "Operational",
              criticality: "Medium",
              purchaseDate: payload.purchaseDate ?? "",
              warrantyEnd: payload.warrantyEnd ?? "",
              amcEnd: "",
              lastPm: null,
              nextPm: "",
              usageHours: 0,
              purchaseValue: 0,
              vendorId: ensureClientVendor(),
              clientId,
              notes: payload.notes,
              firmware: "n/a"
            } as Device,
            now
          );
          audit(context, meta, "Registered asset", id, payload.name, "create");
        });
        return { resultId: id };
      }

      requireRole(context, TECH);
      const parsed = deviceCreateSchema.safeParse(command.payload);
      if (!parsed.success) {
        throw new AppError(400, "invalid_device", "Check the asset details and try again.", parsed.error.flatten());
      }
      const payload = parsed.data;
      const site = findEntity(entityConfigs.sites, payload.siteId);
      if (!site) throw new AppError(400, "invalid_site", "The selected site does not exist.");
      const vendor = findEntity(entityConfigs.vendors, payload.vendorId);
      if (!vendor) throw new AppError(400, "invalid_vendor", "The selected vendor does not exist.");
      if (payload.contractId && !findEntity(entityConfigs.contracts, payload.contractId)) {
        throw new AppError(400, "invalid_contract", "The selected contract does not exist.");
      }
      const now = new Date().toISOString();
      let id = "";
      let tag = "";
      writeTransaction(() => {
        id = nextSequenceId("AST-", "devices", 1018);
        const number = id.split("-")[1];
        const prefix = payload.category.split(" ")[0].slice(0, 3).toUpperCase() || "DEV";
        tag = `${prefix}-${number}`;
        insertEntity(
          entityConfigs.devices,
          {
            ...payload,
            id,
            tag,
            clientId: (payload.clientId != null ? payload.clientId : undefined) as string | undefined,
            lastPm: payload.lastPm ?? null,
            contractId: payload.contractId ?? undefined
          } as Device,
          now
        );
        audit(context, meta, "Added asset", id, `${payload.manufacturer} ${payload.model}`, "create");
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
      const isClient = context.user.role === "Client";
      if (isClient) {
        if (!context.user.clientId) {
          throw new AppError(403, "forbidden", "Your account is not linked to a company.");
        }
      } else {
        requireRole(context, TECH);
      }

      const device = command.payload.deviceId ? requireDevice(command.payload.deviceId) : null;
      if (isClient && device && device.clientId !== context.user.clientId) {
        throw new AppError(403, "forbidden", "You can only report issues for your own equipment.");
      }
      if (
        !isClient &&
        command.payload.clientId &&
        !findEntity(entityConfigs.clients, command.payload.clientId)
      ) {
        throw new AppError(400, "invalid_client", "The selected client does not exist.");
      }
      if (command.payload.assigneeId && !findEntity(entityConfigs.team, command.payload.assigneeId)) {
        throw new AppError(400, "invalid_assignee", "The selected technician does not exist.");
      }

      const now = new Date().toISOString();
      const clientId = isClient
        ? context.user.clientId
        : command.payload.clientId ?? device?.clientId ?? null;
      const status = isClient ? "New" : command.payload.status ?? "New";
      const title = command.payload.title?.trim() || command.payload.issue.slice(0, 80);
      let id = "";

      writeTransaction(() => {
        id = nextSequenceId("TK-", "tickets", 3307);
        const ticket: Ticket = {
          id,
          deviceId: device?.id ?? null,
          reportedBy: isClient ? context.user.name : command.payload.reportedBy,
          createdAt: isClient ? now : command.payload.createdAt ?? now,
          title,
          category: command.payload.category ?? "Other",
          equipmentName: command.payload.equipmentName || device?.name || "",
          assetTag: command.payload.assetTag || device?.tag || "",
          location: command.payload.location || "",
          contactName: command.payload.contactName || (isClient ? context.user.name : ""),
          contactPhone: command.payload.contactPhone || "",
          contactEmail: command.payload.contactEmail || (isClient ? context.user.email : ""),
          preferredVisit: command.payload.preferredVisit || "",
          startedAt: command.payload.startedAt || "",
          issue: command.payload.issue,
          severity: command.payload.severity,
          status,
          workOrderId: isClient ? undefined : command.payload.workOrderId ?? undefined,
          clientId: clientId ?? undefined,
          downtimeImpact: command.payload.downtimeImpact || "",
          safetyNotes: command.payload.safetyNotes || "",
          accessNotes: command.payload.accessNotes || "",
          assigneeId: isClient ? null : command.payload.assigneeId ?? null,
          reporterUserId: isClient ? context.user.id : command.payload.reporterUserId ?? context.user.id
        };
        insertEntity(entityConfigs.tickets, ticket, now);

        for (const photo of command.payload.photos ?? []) {
          if (!validPhotoDataUrl(photo.dataUrl)) {
            throw new AppError(
              400,
              "invalid_photo",
              "One photo could not be read. Use a JPEG, PNG, or WebP image."
            );
          }
          insertTicketAttachment({
            ticketId: id,
            filename: photo.filename,
            mime: photo.mime,
            size: photo.size,
            dataUrl: photo.dataUrl
          });
        }

        audit(context, meta, "Submitted ticket", id, title, "create");
        createNotification({
          title: `New service ticket ${id}`,
          detail: `${title}${ticket.equipmentName ? ` · ${ticket.equipmentName}` : ""}`.slice(0, 500),
          type: command.payload.severity === "Critical" ? "critical" : "info",
          href: `/tickets/${id}`
        });
      });

      const stored = findEntity(entityConfigs.tickets, id);
      if (stored) {
        try {
          await emailNewTicket(stored);
        } catch (error) {
          console.error("Ticket email notification failed", error);
        }
      }
      return { resultId: id };
    }

    case "ticket.update": {
      requireNotClient(context);
      requireRole(context, TECH);
      const existing = requireTicket(context, command.id);
      if (command.patch.deviceId) {
        const device = requireDevice(command.patch.deviceId);
        if (existing.clientId && device.clientId && device.clientId !== existing.clientId) {
          throw new AppError(400, "invalid_device", "That asset belongs to another client.");
        }
      }
      if (command.patch.assigneeId && !findEntity(entityConfigs.team, command.patch.assigneeId)) {
        throw new AppError(400, "invalid_assignee", "The selected technician does not exist.");
      }
      const statusChanged = Boolean(
        command.patch.status && command.patch.status !== existing.status
      );
      writeTransaction(() => {
        updateEntity(entityConfigs.tickets, command.id, command.patch as Partial<Ticket>);
        audit(
          context,
          meta,
          "Updated ticket",
          command.id,
          Object.keys(command.patch).join(", "),
          "update"
        );
      });
      if (statusChanged || command.patch.assigneeId !== undefined) {
        const updated = findEntity(entityConfigs.tickets, command.id);
        if (updated) {
          try {
            await emailClientReply(updated);
          } catch (error) {
            console.error("Ticket update email failed", error);
          }
        }
      }
      return { resultId: command.id };
    }

    case "ticket.message": {
      const ticket = requireTicket(context, command.id);
      const isClient = context.user.role === "Client";
      if (isClient) {
        if (ticket.status === "Closed") {
          throw new AppError(409, "ticket_closed", "This ticket is closed. Start a new ticket instead.");
        }
      } else {
        requireRole(context, TECH);
      }
      const visibility = isClient ? "client" : command.message.visibility;
      let messageId = "";
      writeTransaction(() => {
        messageId = insertTicketMessage({
          ticketId: ticket.id,
          authorUserId: context.user.id,
          authorName: context.user.name,
          authorRole: context.user.role,
          body: command.message.body,
          visibility
        });
        updateEntity(entityConfigs.tickets, ticket.id, {});
        audit(context, meta, "Posted ticket reply", ticket.id, visibility, "update");
        createNotification({
          title: isClient ? `Client reply on ${ticket.id}` : `Reply on ${ticket.id}`,
          detail: `${context.user.name}: ${command.message.body.slice(0, 200)}`,
          type: "info",
          href: isClient ? `/tickets/${ticket.id}` : `/portal/tickets/${ticket.id}`
        });
      });
      const updated = findEntity(entityConfigs.tickets, ticket.id);
      if (updated) {
        try {
          if (isClient) {
            await emailStaffReply(updated, context.user.name, command.message.body);
          } else if (visibility === "client") {
            await emailClientReply(updated);
          }
        } catch (error) {
          console.error("Ticket reply email failed", error);
        }
      }
      return { resultId: messageId };
    }

    case "ticket.convert": {
      requireNotClient(context);
      requireRole(context, TECH);
      const ticket = requireTicket(context, command.id);
      if (ticket.workOrderId && findEntity(entityConfigs.workOrders, ticket.workOrderId)) {
        return { resultId: ticket.workOrderId };
      }

      const now = new Date().toISOString();
      const device = ensureDeviceForTicket(ticket);
      const preferredAssignee =
        ticket.assigneeId && findEntity(entityConfigs.team, ticket.assigneeId)
          ? ticket.assigneeId
          : findEntity(entityConfigs.team, "TM-02")?.id ??
            (getDb().prepare("SELECT id FROM team_members ORDER BY name LIMIT 1").get() as
              | { id: string }
              | undefined)?.id ??
            ensureTeamMemberForUser(context, now);

      const dueAt = dateOffset(
        ticket.severity === "Critical" ? 0 : ticket.severity === "High" ? 1 : 3
      );
      const description = [
        ticket.issue,
        ticket.location ? `Location: ${ticket.location}` : "",
        ticket.downtimeImpact ? `Impact: ${ticket.downtimeImpact}` : "",
        ticket.safetyNotes ? `Safety: ${ticket.safetyNotes}` : "",
        ticket.accessNotes ? `Access: ${ticket.accessNotes}` : "",
        ticket.preferredVisit ? `Preferred visit: ${ticket.preferredVisit}` : "",
        `Client contact: ${ticket.contactName || ticket.reportedBy}${
          ticket.contactPhone ? ` · ${ticket.contactPhone}` : ""
        }`
      ]
        .filter(Boolean)
        .join("\n\n");

      let workOrderId = "";
      writeTransaction(() => {
        workOrderId = nextSequenceId("WO-", "work_orders", 4046);
        const order: WorkOrder = {
          id: workOrderId,
          title: (ticket.title || ticket.issue).slice(0, 120),
          type: "Corrective",
          deviceId: device.id,
          priority: ticket.severity,
          status: "Open",
          assigneeId: preferredAssignee,
          createdAt: now,
          dueAt,
          description: description.slice(0, 8000),
          checklist: [
            { id: "c1", label: "Confirm the reported fault on site", done: false },
            { id: "c2", label: "Identify root cause", done: false },
            { id: "c3", label: "Repair or replace faulty component", done: false },
            { id: "c4", label: "Test and verify normal operation", done: false },
            { id: "c5", label: "Service sign-off and client handover", done: false }
          ],
          parts: [],
          laborHours: 0,
          cost: 0,
          downtimeHours: 0,
          slaHours: ticket.severity === "Critical" ? 4 : ticket.severity === "High" ? 8 : 48,
          sourceTicketId: ticket.id,
          clientId: ticket.clientId ?? device.clientId ?? undefined
        };
        insertEntity(entityConfigs.workOrders, order, now);
        updateEntity(entityConfigs.tickets, ticket.id, {
          status: "Converted",
          workOrderId,
          deviceId: device.id
        });
        audit(
          context,
          meta,
          "Converted ticket to work order",
          workOrderId,
          ticket.title || ticket.issue.slice(0, 200),
          "create"
        );
        createNotification({
          title: `Work order ${workOrderId} created`,
          detail: `${ticket.id} · ${ticket.title}`.slice(0, 500),
          type: "success",
          href: `/work-orders/${workOrderId}`
        });
      });

      const updated = findEntity(entityConfigs.tickets, ticket.id);
      if (updated) {
        try {
          await emailClientReply(updated);
        } catch (error) {
          console.error("Ticket conversion email failed", error);
        }
      }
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
      // Personal preferences (theme, density, site scope) belong to each user,
      // so clients may change their own view. Organization keys stay behind
      // the manager check below.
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
