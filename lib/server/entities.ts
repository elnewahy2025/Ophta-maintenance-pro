import type {
  Calibration,
  Client,
  ComplianceDoc,
  Contract,
  Device,
  PMSchedule,
  Part,
  Site,
  TeamMember,
  Ticket,
  Vendor,
  WorkOrder
} from "../types";
import { getDb, writeTransaction } from "./db";

type FieldKind = "text" | "number" | "bool" | "json" | "nullableText";

export type EntityConfig<T> = {
  table: string;
  fields: Record<keyof T & string, FieldKind>;
  columns?: Partial<Record<keyof T & string, string>>;
  orderBy?: string;
};

const camelToSnake = (value: string) => value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

function columnFor<T>(config: EntityConfig<T>, key: string): string {
  const overrides = config.columns as Record<string, string> | undefined;
  return overrides?.[key] ?? camelToSnake(key);
}

const clients: EntityConfig<Client> = {
  table: "clients",
  orderBy: "name ASC",
  fields: { id: "text", name: "text", contactName: "text", email: "text", phone: "text", address: "text", notes: "text" }
};

const sites: EntityConfig<Site> = {
  table: "sites",
  orderBy: "name ASC",
  fields: { id: "text", name: "text", short: "text", address: "text", kind: "text" }
};

const vendors: EntityConfig<Vendor> = {
  table: "vendors",
  orderBy: "name ASC",
  fields: {
    id: "text", name: "text", type: "text", contact: "text", email: "text", phone: "text",
    rating: "number", responseHours: "number", city: "text"
  }
};

const contracts: EntityConfig<Contract> = {
  table: "contracts",
  orderBy: "end ASC",
  fields: {
    id: "text", vendorId: "text", title: "text", type: "text", start: "text", end: "text",
    value: "number", coverage: "text", slaHours: "number", status: "text"
  }
};

const team: EntityConfig<TeamMember> = {
  table: "team_members",
  orderBy: "name ASC",
  fields: {
    id: "text", name: "text", initials: "text", role: "text", email: "text", phone: "text",
    specialties: "json", certifications: "json", activeJobs: "number", utilization: "number", status: "text"
  },
  columns: { specialties: "specialties_json", certifications: "certifications_json" }
};

const devices: EntityConfig<Device> = {
  table: "devices",
  orderBy: "tag ASC",
  fields: {
    id: "text", tag: "text", name: "text", manufacturer: "text", model: "text", serial: "text",
    category: "text", siteId: "text", department: "text", status: "text", criticality: "text",
    purchaseDate: "text", warrantyEnd: "text", amcEnd: "text", lastPm: "nullableText", nextPm: "text",
    usageHours: "number", purchaseValue: "number", vendorId: "text", contractId: "nullableText",
    clientId: "nullableText", notes: "text", firmware: "text"
  }
};

const workOrders: EntityConfig<WorkOrder> = {
  table: "work_orders",
  orderBy: "created_at DESC",
  fields: {
    id: "text", title: "text", type: "text", deviceId: "text", priority: "text", status: "text",
    assigneeId: "text", createdAt: "text", dueAt: "text", completedAt: "nullableText",
    description: "text", checklist: "json", parts: "json", laborHours: "number", cost: "number",
    downtimeHours: "number", slaHours: "number", signedBy: "nullableText", sourceTicketId: "nullableText",
    clientId: "nullableText"
  },
  columns: { checklist: "checklist_json", parts: "parts_json" }
};

const pms: EntityConfig<PMSchedule> = {
  table: "pms",
  orderBy: "next_due ASC",
  fields: {
    id: "text", deviceId: "text", title: "text", frequency: "text", lastDone: "text",
    nextDue: "text", assigneeId: "text", checklist: "json", active: "bool",
    estimatedHours: "number", meterInterval: "number"
  },
  columns: { checklist: "checklist_json" }
};

const calibrations: EntityConfig<Calibration> = {
  table: "calibrations",
  orderBy: "date DESC",
  fields: {
    id: "text", deviceId: "text", standard: "text", performedBy: "text", date: "text",
    nextDue: "text", result: "text", certificate: "text", notes: "text"
  }
};

const parts: EntityConfig<Part> = {
  table: "parts",
  orderBy: "name ASC",
  fields: {
    id: "text", sku: "text", name: "text", category: "text", stock: "number", min: "number",
    reorderQty: "number", unitCost: "number", location: "text", supplierId: "text", unit: "text"
  }
};

const tickets: EntityConfig<Ticket> = {
  table: "tickets",
  orderBy: "created_at DESC",
  fields: {
    id: "text", deviceId: "nullableText", reportedBy: "text", createdAt: "text", issue: "text",
    severity: "text", status: "text", workOrderId: "nullableText", clientId: "nullableText",
    title: "text", category: "text", equipmentName: "text", assetTag: "text", location: "text",
    contactName: "text", contactPhone: "text", contactEmail: "text", preferredVisit: "text",
    startedAt: "text", downtimeImpact: "text", safetyNotes: "text", accessNotes: "text",
    assigneeId: "nullableText", reporterUserId: "nullableText"
  }
};

const compliance: EntityConfig<ComplianceDoc> = {
  table: "compliance_docs",
  orderBy: "name ASC",
  fields: {
    id: "text", name: "text", category: "text", standard: "text", owner: "text",
    expiry: "nullableText", status: "text", linkedDeviceId: "nullableText", version: "text"
  }
};

export const entityConfigs = {
  clients,
  sites,
  vendors,
  contracts,
  team,
  devices,
  workOrders,
  pms,
  calibrations,
  parts,
  tickets,
  compliance
};

function decode(kind: FieldKind, value: unknown): unknown {
  if (value === null || value === undefined) return kind === "nullableText" ? null : value;
  switch (kind) {
    case "number":
      return Number(value);
    case "bool":
      return Boolean(value);
    case "json":
      try {
        return JSON.parse(String(value));
      } catch {
        return [];
      }
    default:
      return String(value);
  }
}

function encode(kind: FieldKind, value: unknown): unknown {
  if (value === null || value === undefined) return null;
  switch (kind) {
    case "number":
      return Number(value);
    case "bool":
      return value ? 1 : 0;
    case "json":
      return JSON.stringify(value);
    default:
      return value;
  }
}

export function fromRow<T>(config: EntityConfig<T>, row: Record<string, unknown>): T {
  const result: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(config.fields) as [string, FieldKind][]) {
    result[key] = decode(kind, row[columnFor(config, key)]);
  }
  return result as T;
}

export function toRow<T>(config: EntityConfig<T>, value: Partial<T>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(config.fields) as [string, FieldKind][]) {
    if (Object.prototype.hasOwnProperty.call(value, key)) {
      const fieldValue = (value as Record<string, unknown>)[key];
      if (fieldValue !== undefined) row[columnFor(config, key)] = encode(kind, fieldValue);
    }
  }
  return row;
}

export function listEntities<T>(config: EntityConfig<T>): T[] {
  const rows = getDb()
    .prepare(`SELECT * FROM ${config.table}${config.orderBy ? ` ORDER BY ${config.orderBy}` : ""}`)
    .all() as Record<string, unknown>[];
  return rows.map((row) => fromRow(config, row));
}

export function findEntity<T>(config: EntityConfig<T>, id: string): T | null {
  const row = getDb().prepare(`SELECT * FROM ${config.table} WHERE id = ?`).get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? fromRow(config, row) : null;
}

export function insertEntity<T>(config: EntityConfig<T>, value: T, now = new Date().toISOString()): void {
  const row = toRow(config, value);
  if (!("created_at" in row)) row.created_at = now;
  row.updated_at = now;
  const columns = Object.keys(row);
  const placeholders = columns.map(() => "?").join(", ");
  getDb()
    .prepare(`INSERT INTO ${config.table} (${columns.join(", ")}) VALUES (${placeholders})`)
    .run(...columns.map((column) => row[column]));
}

export function insertMany<T>(config: EntityConfig<T>, values: T[], now = new Date().toISOString()): void {
  writeTransaction((db) => {
    for (const value of values) {
      const row = toRow(config, value);
      if (!("created_at" in row)) row.created_at = now;
      row.updated_at = now;
      const columns = Object.keys(row);
      const placeholders = columns.map(() => "?").join(", ");
      db.prepare(`INSERT INTO ${config.table} (${columns.join(", ")}) VALUES (${placeholders})`).run(
        ...columns.map((column) => row[column])
      );
    }
  });
}

export function updateEntity<T>(
  config: EntityConfig<T>,
  id: string,
  patch: Partial<T>,
  now = new Date().toISOString()
): boolean {
  const row = toRow(config, patch);
  row.updated_at = now;
  const columns = Object.keys(row);
  if (columns.length === 0) return false;
  const result = getDb()
    .prepare(`UPDATE ${config.table} SET ${columns.map((column) => `${column} = ?`).join(", ")} WHERE id = ?`)
    .run(...columns.map((column) => row[column]), id);
  return result.changes > 0;
}

export function deleteEntity<T>(config: EntityConfig<T>, id: string): boolean {
  return getDb().prepare(`DELETE FROM ${config.table} WHERE id = ?`).run(id).changes > 0;
}

export function countEntities(table: string): number {
  const row = getDb().prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number };
  return Number(row.count);
}

export function nextSequenceId(prefix: string, table: string, floor: number, pad = 0): string {
  const rows = getDb().prepare(`SELECT id FROM ${table} WHERE id LIKE ?`).all(`${prefix}%`) as { id: string }[];
  const numbers = rows
    .map((row) => Number(row.id.slice(prefix.length)))
    .filter((value) => Number.isFinite(value));
  const next = Math.max(floor, ...numbers) + 1;
  return `${prefix}${pad ? String(next).padStart(pad, "0") : next}`;
}
