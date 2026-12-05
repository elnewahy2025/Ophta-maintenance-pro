import { z } from "zod";

export const roleSchema = z.enum(["Admin", "Manager", "Technician", "Viewer", "Client"]);

const text = (max = 500) => z.string().trim().min(1).max(max);
const optionalText = (max = 500) => z.string().trim().max(max).default("");
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a YYYY-MM-DD date");
const timestamp = z.string().datetime({ offset: true });
const money = z.number().finite().min(0).max(1_000_000_000);
const hours = z.number().finite().min(0).max(100_000);

export const checklistSchema = z
  .array(
    z
      .object({
        id: text(40),
        label: text(300),
        done: z.boolean()
      })
      .strict()
  )
  .max(100);

const workOrderPartsSchema = z
  .array(
    z
      .object({
        partId: text(40),
        qty: z.number().int().min(1).max(100_000)
      })
      .strict()
  )
  .max(100);

const workOrderBase = {
  title: text(200),
  type: z.enum(["Corrective", "Preventive", "Calibration", "Inspection", "Installation"]),
  deviceId: text(40),
  priority: z.enum(["Critical", "High", "Medium", "Low"]),
  status: z.enum(["Open", "In Progress", "On Hold", "Completed", "Cancelled"]),
  assigneeId: text(40),
  dueAt: dateString,
  description: z.string().trim().max(8000).default(""),
  checklist: checklistSchema.default([]),
  parts: workOrderPartsSchema.default([]),
  laborHours: hours.default(0),
  cost: money.default(0),
  downtimeHours: hours.default(0),
  slaHours: z.number().finite().min(0).max(8760).default(48),
  signedBy: z.string().trim().max(120).nullish(),
  sourceTicketId: z.string().trim().max(40).nullish(),
  clientId: z.string().trim().max(40).nullish()
};

export const workOrderCreateSchema = z
  .object({
    ...workOrderBase,
    createdAt: timestamp.optional(),
    completedAt: timestamp.nullish()
  })
  .strict();

export const workOrderUpdateSchema = z
  .object({
    ...workOrderBase,
    completedAt: timestamp.nullish()
  })
  .partial()
  .strict();

export const deviceCreateSchema = z
  .object({
    name: text(160),
    manufacturer: text(120),
    model: text(120),
    serial: text(120),
    category: text(80),
    siteId: text(40),
    department: z.string().trim().max(120).default("Unassigned"),
    status: z.enum(["Operational", "In Maintenance", "Fault", "Retired"]),
    criticality: z.enum(["High", "Medium", "Low"]),
    purchaseDate: dateString,
    warrantyEnd: dateString,
    amcEnd: dateString,
    lastPm: dateString.nullish(),
    nextPm: dateString,
    usageHours: hours.default(0),
    purchaseValue: money.default(0),
    vendorId: text(40),
    contractId: z.string().trim().max(40).nullish(),
    clientId: z.string().trim().max(40).nullish(),
    notes: z.string().trim().max(4000).default(""),
    firmware: z.string().trim().max(80).default("n/a")
  })
  .strict();

export const deviceUpdateSchema = deviceCreateSchema.partial().strict();

const pmBase = {
  deviceId: text(40),
  title: text(200),
  frequency: z.enum(["Monthly", "Quarterly", "Semi-annual", "Annual", "Biennial"]),
  lastDone: dateString,
  nextDue: dateString,
  assigneeId: text(40),
  checklist: z.array(text(300)).max(100).default([]),
  active: z.boolean().default(true),
  estimatedHours: hours.default(1),
  meterInterval: z.number().finite().min(0).max(1_000_000).nullish()
};

export const pmCreateSchema = z.object(pmBase).strict();
export const pmUpdateSchema = z.object(pmBase).partial().strict();

export const calibrationCreateSchema = z
  .object({
    deviceId: text(40),
    standard: text(200),
    performedBy: text(120),
    date: dateString,
    nextDue: dateString,
    result: z.enum(["Pass", "Fail", "Adjusted"]),
    certificate: z.string().trim().max(160).default(""),
    notes: z.string().trim().max(4000).default("")
  })
  .strict();

export const partCreateSchema = z
  .object({
    sku: text(80),
    name: text(160),
    category: text(80),
    stock: z.number().finite().min(0).max(10_000_000),
    min: z.number().finite().min(0).max(10_000_000),
    reorderQty: z.number().finite().min(0).max(10_000_000),
    unitCost: money,
    location: z.string().trim().max(120).default(""),
    supplierId: text(40),
    unit: z.string().trim().max(20).default("ea")
  })
  .strict();

const ticketBase = {
  deviceId: text(40),
  reportedBy: text(120),
  issue: text(4000),
  severity: z.enum(["Critical", "High", "Medium", "Low"]),
  status: z.enum(["New", "Triaged", "Converted", "Closed"]),
  workOrderId: z.string().trim().max(40).nullish(),
  clientId: z.string().trim().max(40).nullish()
};

export const ticketCreateSchema = z
  .object({ ...ticketBase, createdAt: timestamp.optional() })
  .strict();
export const ticketUpdateSchema = z.object(ticketBase).partial().strict();

const complianceBase = {
  name: text(200),
  category: z.enum(["Regulatory", "Policy", "Certificate", "CAPA", "Recall", "Training"]),
  standard: text(120),
  owner: text(120),
  expiry: dateString.nullish(),
  status: z.enum(["Valid", "Expiring", "Expired", "Open", "Closed"]),
  linkedDeviceId: z.string().trim().max(40).nullish(),
  version: z.string().trim().max(40).default("1.0")
};

export const complianceCreateSchema = z.object(complianceBase).strict();
export const complianceUpdateSchema = z.object(complianceBase).partial().strict();

const vendorBase = {
  name: text(160),
  type: z.enum(["OEM", "Service Provider", "Parts Supplier", "Calibration Lab"]),
  contact: text(120),
  email: z.string().trim().email().max(200),
  phone: text(60),
  rating: z.number().finite().min(0).max(5),
  responseHours: z.number().finite().min(0).max(8760),
  city: z.string().trim().max(120).default("")
};

export const vendorCreateSchema = z.object(vendorBase).strict();
export const vendorUpdateSchema = z.object(vendorBase).partial().strict();

const contractBase = {
  vendorId: text(40),
  title: text(200),
  type: z.enum(["AMC", "Warranty", "Service", "Software"]),
  start: dateString,
  end: dateString,
  value: money,
  coverage: z.string().trim().max(3000).default(""),
  slaHours: z.number().finite().min(0).max(8760),
  status: z.enum(["Active", "Expiring", "Expired"])
};

export const contractCreateSchema = z.object(contractBase).strict();
export const contractUpdateSchema = z.object(contractBase).partial().strict();

const teamBase = {
  name: text(120),
  initials: z.string().trim().min(1).max(4),
  role: text(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(60).default(""),
  specialties: z.array(text(80)).max(40).default([]),
  certifications: z
    .array(z.object({ name: text(160), expiry: dateString }).strict())
    .max(100)
    .default([]),
  activeJobs: z.number().int().min(0).max(10_000).default(0),
  utilization: z.number().finite().min(0).max(100).default(0),
  status: z.enum(["Available", "On Job", "Off Duty"])
};

export const teamCreateSchema = z.object(teamBase).strict();
export const teamUpdateSchema = z.object(teamBase).partial().strict();

export const settingsPatchSchema = z
  .object({
    theme: z.enum(["light", "dark"]),
    activeSite: z.string().trim().max(40),
    compact: z.boolean(),
    organization: text(160),
    contactName: text(120),
    contactEmail: z.string().trim().email().max(200),
    contactPhone: z.string().trim().max(60),
    timezone: text(80),
    notifyCritical: z.boolean(),
    notifyPm: z.boolean(),
    notifyStock: z.boolean(),
    notifyContracts: z.boolean(),
    weeklyDigest: z.boolean(),
    autoAssign: z.boolean(),
    requireSignoff: z.boolean(),
    slaCritical: z.number().finite().min(1).max(8760),
    slaHigh: z.number().finite().min(1).max(8760),
    slaMedium: z.number().finite().min(1).max(8760),
    slaLow: z.number().finite().min(1).max(8760),
    defaultWorkOrderView: z.enum(["list", "board"]),
    currency: z.enum(["USD", "CAD", "GBP", "EUR"])
  })
  .partial()
  .strict();

export const passwordSchema = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(200, "Password is too long")
  .refine((value) => /[A-Za-z]/.test(value) && /[0-9]/.test(value), {
    message: "Include at least one letter and one number"
  });

export const emailSchema = z.string().trim().email("Enter a valid email address").max(200).toLowerCase();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(200),
    remember: z.boolean().optional().default(false)
  })
  .strict();

export const setupSchema = z
  .object({
    organization: text(160),
    name: text(120),
    email: emailSchema,
    password: passwordSchema,
    seedSampleData: z.boolean().optional().default(true)
  })
  .strict();

const idSchema = z.string().trim().min(1).max(60);
const commandBase = {};

export const commandSchema = z.discriminatedUnion("type", [
  z.object({ ...commandBase, type: z.literal("workOrder.create"), payload: workOrderCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("workOrder.update"), id: idSchema, patch: workOrderUpdateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("workOrder.complete"), id: idSchema, signedBy: z.string().trim().max(120).optional() }).strict(),
  z.object({ ...commandBase, type: z.literal("workOrder.delete"), id: idSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("device.create"), payload: deviceCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("device.update"), id: idSchema, patch: deviceUpdateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("pm.create"), payload: pmCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("pm.update"), id: idSchema, patch: pmUpdateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("pm.complete"), id: idSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("pm.dispatch"), id: idSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("calibration.create"), payload: calibrationCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("part.create"), payload: partCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("part.adjustStock"), id: idSchema, delta: z.number().finite().min(-1_000_000).max(1_000_000) }).strict(),
  z.object({ ...commandBase, type: z.literal("part.receiveStock"), id: idSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("ticket.create"), payload: ticketCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("ticket.update"), id: idSchema, patch: ticketUpdateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("ticket.convert"), id: idSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("compliance.create"), payload: complianceCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("compliance.update"), id: idSchema, patch: complianceUpdateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("vendor.create"), payload: vendorCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("vendor.update"), id: idSchema, patch: vendorUpdateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("contract.create"), payload: contractCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("contract.update"), id: idSchema, patch: contractUpdateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("team.create"), payload: teamCreateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("team.update"), id: idSchema, patch: teamUpdateSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("notification.read"), id: idSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("notification.readAll") }).strict(),
  z.object({ ...commandBase, type: z.literal("settings.update"), patch: settingsPatchSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("user.create"), payload: z.object({ name: text(120), email: emailSchema, role: roleSchema, password: passwordSchema, teamMemberId: idSchema.nullish(), clientId: idSchema.nullish() }).strict() }).strict(),
  z.object({ ...commandBase, type: z.literal("user.update"), id: idSchema, patch: z.object({ name: text(120), role: roleSchema, active: z.boolean(), teamMemberId: idSchema.nullish(), clientId: idSchema.nullish() }).partial().strict() }).strict(),
  z.object({ ...commandBase, type: z.literal("user.password"), id: idSchema, password: passwordSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("client.create"), payload: z.object({
      name: text(200), contactName: optionalText(200), email: optionalText(200), phone: optionalText(60), address: optionalText(400), notes: optionalText(2000)
    }).strict() }).strict(),
  z.object({ ...commandBase, type: z.literal("client.update"), id: idSchema, patch: z.object({
      name: text(200).optional(), contactName: optionalText(200).optional(), email: optionalText(200).optional(), phone: optionalText(60).optional(), address: optionalText(400).optional(), notes: optionalText(2000).optional()
    }).strict().refine((v) => Object.keys(v).length > 0, "At least one field must be provided") }).strict(),
  z.object({ ...commandBase, type: z.literal("client.delete"), id: idSchema }).strict(),
  z.object({ ...commandBase, type: z.literal("admin.reset") }).strict()
]);

export type Command = z.infer<typeof commandSchema>;
export type WorkOrderCreateInput = z.infer<typeof workOrderCreateSchema>;
export type DeviceCreateInput = z.infer<typeof deviceCreateSchema>;
export type PMCreateInput = z.infer<typeof pmCreateSchema>;
export type CalibrationCreateInput = z.infer<typeof calibrationCreateSchema>;
export type PartCreateInput = z.infer<typeof partCreateSchema>;
export type TicketCreateInput = z.infer<typeof ticketCreateSchema>;
export type ComplianceCreateInput = z.infer<typeof complianceCreateSchema>;
export type VendorCreateInput = z.infer<typeof vendorCreateSchema>;
export type ContractCreateInput = z.infer<typeof contractCreateSchema>;
export type TeamCreateInput = z.infer<typeof teamCreateSchema>;
export type SettingsPatchInput = z.infer<typeof settingsPatchSchema>;
