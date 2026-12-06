import type { Settings } from "../types";
import { getDb } from "./db";
import { getPreferences } from "./users";

type OrgSettingsRow = {
  organization: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  timezone: string;
  notify_critical: number;
  notify_pm: number;
  notify_stock: number;
  notify_contracts: number;
  weekly_digest: number;
  auto_assign: number;
  require_signoff: number;
  sla_critical: number;
  sla_high: number;
  sla_medium: number;
  sla_low: number;
  currency: string;
  simple_mode: number;
};

export const DEFAULT_ORG_SETTINGS: Omit<
  Settings,
  "theme" | "activeSite" | "compact" | "defaultWorkOrderView"
> = {
  organization: "Optra Maintenance",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  timezone: "UTC",
  notifyCritical: true,
  notifyPm: true,
  notifyStock: true,
  notifyContracts: true,
  weeklyDigest: true,
  autoAssign: true,
  requireSignoff: true,
  slaCritical: 4,
  slaHigh: 8,
  slaMedium: 48,
  slaLow: 72,
  currency: "USD",
  simpleMode: true
};

export function defaultSimpleMode(): boolean {
  const value = process.env.OPTRA_SIMPLE_MODE;
  if (value === undefined || value === "") return true;
  return value !== "0" && value.toLowerCase() !== "false";
}

export function hasOrganizationSettings(): boolean {
  const row = getDb().prepare("SELECT COUNT(*) AS count FROM app_settings").get() as { count: number };
  return Number(row.count) > 0;
}

export function ensureOrganizationSettings(input?: Partial<Settings>): void {
  if (hasOrganizationSettings()) return;
  const now = new Date().toISOString();
  const merged = { ...DEFAULT_ORG_SETTINGS, simpleMode: defaultSimpleMode(), ...pickOrg(input ?? {}) };
  getDb()
    .prepare(
      `INSERT INTO app_settings
        (id, organization, contact_name, contact_email, contact_phone, timezone,
         notify_critical, notify_pm, notify_stock, notify_contracts, weekly_digest,
         auto_assign, require_signoff, sla_critical, sla_high, sla_medium, sla_low, currency,
         simple_mode, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      merged.organization,
      merged.contactName,
      merged.contactEmail,
      merged.contactPhone,
      merged.timezone,
      merged.notifyCritical ? 1 : 0,
      merged.notifyPm ? 1 : 0,
      merged.notifyStock ? 1 : 0,
      merged.notifyContracts ? 1 : 0,
      merged.weeklyDigest ? 1 : 0,
      merged.autoAssign ? 1 : 0,
      merged.requireSignoff ? 1 : 0,
      merged.slaCritical,
      merged.slaHigh,
      merged.slaMedium,
      merged.slaLow,
      merged.currency,
      merged.simpleMode ? 1 : 0,
      now
    );
}

export function getOrganizationSettings(): Omit<
  Settings,
  "theme" | "activeSite" | "compact" | "defaultWorkOrderView"
> {
  ensureOrganizationSettings();
  const row = getDb().prepare("SELECT * FROM app_settings WHERE id = 1").get() as OrgSettingsRow;
  return {
    organization: row.organization,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    timezone: row.timezone,
    notifyCritical: Boolean(row.notify_critical),
    notifyPm: Boolean(row.notify_pm),
    notifyStock: Boolean(row.notify_stock),
    notifyContracts: Boolean(row.notify_contracts),
    weeklyDigest: Boolean(row.weekly_digest),
    autoAssign: Boolean(row.auto_assign),
    requireSignoff: Boolean(row.require_signoff),
    slaCritical: Number(row.sla_critical),
    slaHigh: Number(row.sla_high),
    slaMedium: Number(row.sla_medium),
    slaLow: Number(row.sla_low),
    currency: row.currency,
    simpleMode: row.simple_mode === undefined ? defaultSimpleMode() : Boolean(row.simple_mode)
  };
}

export function getSettings(userId: string): Settings {
  return {
    ...getOrganizationSettings(),
    ...getPreferences(userId)
  };
}

const ORG_KEYS = [
  "organization",
  "contactName",
  "contactEmail",
  "contactPhone",
  "timezone",
  "notifyCritical",
  "notifyPm",
  "notifyStock",
  "notifyContracts",
  "weeklyDigest",
  "autoAssign",
  "requireSignoff",
  "slaCritical",
  "slaHigh",
  "slaMedium",
  "slaLow",
  "currency",
  "simpleMode"
] as const;

type OrgKey = (typeof ORG_KEYS)[number];

export function pickOrg(patch: Partial<Settings>): Partial<Settings> {
  const result: Partial<Settings> = {};
  for (const key of ORG_KEYS) {
    if (patch[key] !== undefined) {
      (result as Record<string, unknown>)[key] = patch[key];
    }
  }
  return result;
}

export function updateOrganizationSettings(patch: Partial<Settings>): void {
  const org = pickOrg(patch);
  const keys = Object.keys(org) as OrgKey[];
  if (keys.length === 0) return;
  const columns = keys
    .map((key) => `${key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)} = ?`)
    .join(", ");
  const values = keys.map((key) => {
    const value = org[key];
    return typeof value === "boolean" ? (value ? 1 : 0) : (value as string | number);
  });
  getDb()
    .prepare(`UPDATE app_settings SET ${columns}, updated_at = ? WHERE id = 1`)
    .run(...values, new Date().toISOString());
}
