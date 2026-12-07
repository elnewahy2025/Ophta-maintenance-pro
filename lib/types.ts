export type Role = "Admin" | "Manager" | "Technician" | "Viewer" | "Client";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamMemberId: string | null;
  clientId: string | null;
  initials: string;
  csrfToken: string;
};

export type Client = {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
};

export type Site = {
  id: string;
  name: string;
  short: string;
  address: string;
  kind: "Plant" | "Satellite" | "Depot" | "Warehouse" | "Office" | "Workshop";
};

export type DeviceStatus = "Operational" | "In Maintenance" | "Fault" | "Retired";
export type Criticality = "High" | "Medium" | "Low";

export type Device = {
  id: string;
  tag: string;
  name: string;
  manufacturer: string;
  model: string;
  serial: string;
  category: string;
  siteId: string;
  department: string;
  status: DeviceStatus;
  criticality: Criticality;
  purchaseDate: string;
  warrantyEnd: string;
  amcEnd: string;
  lastPm: string | null;
  nextPm: string;
  usageHours: number;
  purchaseValue: number;
  vendorId: string;
  contractId?: string;
  clientId?: string;
  notes: string;
  firmware: string;
};

/** What a client supplies when registering equipment in the portal. */
export type ClientDevicePayload = {
  name: string;
  manufacturer?: string;
  model?: string;
  serial?: string;
  category?: string;
  location?: string;
  purchaseDate?: string;
  warrantyEnd?: string;
  notes?: string;
};

export type WOStatus = "Open" | "In Progress" | "On Hold" | "Completed" | "Cancelled";
export type WOPriority = "Critical" | "High" | "Medium" | "Low";
export type WOType = "Corrective" | "Preventive" | "Calibration" | "Inspection" | "Installation";

export type ChecklistItem = { id: string; label: string; done: boolean };

export type WorkOrder = {
  id: string;
  title: string;
  type: WOType;
  deviceId: string;
  priority: WOPriority;
  status: WOStatus;
  assigneeId: string;
  createdAt: string;
  dueAt: string;
  completedAt?: string;
  description: string;
  checklist: ChecklistItem[];
  parts: { partId: string; qty: number }[];
  laborHours: number;
  cost: number;
  downtimeHours: number;
  slaHours: number;
  signedBy?: string;
  sourceTicketId?: string;
  clientId?: string;
};

export type PMFrequency = "Monthly" | "Quarterly" | "Semi-annual" | "Annual" | "Biennial";

export type PMSchedule = {
  id: string;
  deviceId: string;
  title: string;
  frequency: PMFrequency;
  lastDone: string;
  nextDue: string;
  assigneeId: string;
  checklist: string[];
  active: boolean;
  estimatedHours: number;
  meterInterval?: number;
};

export type Calibration = {
  id: string;
  deviceId: string;
  standard: string;
  performedBy: string;
  date: string;
  nextDue: string;
  result: "Pass" | "Fail" | "Adjusted";
  certificate: string;
  notes: string;
};

export type Part = {
  id: string;
  sku: string;
  name: string;
  category: string;
  stock: number;
  min: number;
  reorderQty: number;
  unitCost: number;
  location: string;
  supplierId: string;
  unit: string;
};

export type Vendor = {
  id: string;
  name: string;
  type: "OEM" | "Service Provider" | "Parts Supplier" | "Calibration Lab";
  contact: string;
  email: string;
  phone: string;
  rating: number;
  responseHours: number;
  city: string;
};

export type Contract = {
  id: string;
  vendorId: string;
  title: string;
  type: "AMC" | "Warranty" | "Service" | "Software";
  start: string;
  end: string;
  value: number;
  coverage: string;
  slaHours: number;
  status: "Active" | "Expiring" | "Expired";
};

export type TicketStatus =
  | "New"
  | "Acknowledged"
  | "Triaged"
  | "In Progress"
  | "Resolved"
  | "Converted"
  | "Closed";

export type TicketSeverity = "Critical" | "High" | "Medium" | "Low";

export type TicketCategory =
  | "Mechanical"
  | "Electrical"
  | "HVAC"
  | "Plumbing"
  | "Hydraulic"
  | "Controls"
  | "Safety"
  | "Other";

export type Ticket = {
  id: string;
  deviceId: string | null;
  reportedBy: string;
  createdAt: string;
  title: string;
  category: TicketCategory;
  equipmentName: string;
  assetTag: string;
  location: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  preferredVisit: string;
  startedAt: string;
  issue: string;
  severity: TicketSeverity;
  status: TicketStatus;
  workOrderId?: string;
  clientId?: string;
  downtimeImpact: string;
  safetyNotes: string;
  accessNotes: string;
  assigneeId?: string | null;
  reporterUserId?: string | null;
};

export type TicketAttachment = {
  id: string;
  filename: string;
  mime: string;
  size: number;
  dataUrl: string;
  createdAt: string;
};

export type TicketPhotoInput = {
  filename: string;
  mime: "image/jpeg" | "image/png" | "image/webp";
  size: number;
  dataUrl: string;
};

export type TicketCreatePayload = Partial<Omit<Ticket, "id">> & {
  reportedBy: string;
  issue: string;
  severity: TicketSeverity;
  photos?: TicketPhotoInput[];
};

export type TicketMessage = {
  id: string;
  ticketId: string;
  authorUserId: string | null;
  authorName: string;
  authorRole: Role;
  body: string;
  visibility: "client" | "internal";
  createdAt: string;
};

export type TicketWorkOrderSummary = {
  id: string;
  status: WOStatus;
  priority: WOPriority;
  dueAt: string;
  assigneeName: string;
  checklistDone: number;
  checklistTotal: number;
  completedAt?: string;
};

export type TicketDetail = {
  ticket: Ticket;
  messages: TicketMessage[];
  attachments: TicketAttachment[];
  clientName: string;
  assigneeName: string;
  workOrder: TicketWorkOrderSummary | null;
};

export type TeamMember = {
  id: string;
  name: string;
  initials: string;
  role: string;
  email: string;
  phone: string;
  specialties: string[];
  certifications: { name: string; expiry: string }[];
  activeJobs: number;
  utilization: number;
  status: "Available" | "On Job" | "Off Duty";
};

export type ComplianceDoc = {
  id: string;
  name: string;
  category: "Regulatory" | "Policy" | "Certificate" | "CAPA" | "Recall" | "Training";
  standard: string;
  owner: string;
  expiry: string | null;
  status: "Valid" | "Expiring" | "Expired" | "Open" | "Closed";
  linkedDeviceId?: string;
  version: string;
};

export type AuditEvent = {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  type: "create" | "update" | "complete" | "delete" | "login" | "export" | "approve";
};

export type AppNotification = {
  id: string;
  title: string;
  detail: string;
  at: string;
  type: "critical" | "warning" | "info" | "success";
  read: boolean;
  href?: string;
};

export type UserSummary = {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamMemberId: string | null;
  clientId: string | null;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

export type Settings = {
  theme: "light" | "dark";
  activeSite: string;
  compact: boolean;
  organization: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  timezone: string;
  notifyCritical: boolean;
  notifyPm: boolean;
  notifyStock: boolean;
  notifyContracts: boolean;
  weeklyDigest: boolean;
  autoAssign: boolean;
  requireSignoff: boolean;
  slaCritical: number;
  slaHigh: number;
  slaMedium: number;
  slaLow: number;
  defaultWorkOrderView: "list" | "board";
  currency: string;
  simpleMode: boolean;
};

export type AppState = {
  users: UserSummary[];
  clients: Client[];
  sites: Site[];
  devices: Device[];
  workOrders: WorkOrder[];
  pms: PMSchedule[];
  calibrations: Calibration[];
  parts: Part[];
  vendors: Vendor[];
  contracts: Contract[];
  tickets: Ticket[];
  team: TeamMember[];
  compliance: ComplianceDoc[];
  audit: AuditEvent[];
  notifications: AppNotification[];
  settings: Settings;
};
