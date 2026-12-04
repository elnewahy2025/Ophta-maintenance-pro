CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE sites (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short TEXT NOT NULL,
  address TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  contact TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  rating REAL NOT NULL DEFAULT 0,
  response_hours REAL NOT NULL DEFAULT 0,
  city TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE contracts (
  id TEXT PRIMARY KEY,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  start TEXT NOT NULL,
  end TEXT NOT NULL,
  value REAL NOT NULL DEFAULT 0,
  coverage TEXT NOT NULL DEFAULT '',
  sla_hours REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE team_members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  initials TEXT NOT NULL,
  role TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  specialties_json TEXT NOT NULL DEFAULT '[]',
  certifications_json TEXT NOT NULL DEFAULT '[]',
  active_jobs INTEGER NOT NULL DEFAULT 0,
  utilization REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE devices (
  id TEXT PRIMARY KEY,
  tag TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  manufacturer TEXT NOT NULL,
  model TEXT NOT NULL,
  serial TEXT NOT NULL,
  category TEXT NOT NULL,
  site_id TEXT NOT NULL REFERENCES sites(id),
  department TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  criticality TEXT NOT NULL,
  purchase_date TEXT NOT NULL,
  warranty_end TEXT NOT NULL,
  amc_end TEXT NOT NULL,
  last_pm TEXT,
  next_pm TEXT NOT NULL,
  usage_hours REAL NOT NULL DEFAULT 0,
  purchase_value REAL NOT NULL DEFAULT 0,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  contract_id TEXT REFERENCES contracts(id),
  notes TEXT NOT NULL DEFAULT '',
  firmware TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE work_orders (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  device_id TEXT NOT NULL REFERENCES devices(id),
  priority TEXT NOT NULL,
  status TEXT NOT NULL,
  assignee_id TEXT NOT NULL REFERENCES team_members(id),
  created_at TEXT NOT NULL,
  due_at TEXT NOT NULL,
  completed_at TEXT,
  description TEXT NOT NULL DEFAULT '',
  checklist_json TEXT NOT NULL DEFAULT '[]',
  parts_json TEXT NOT NULL DEFAULT '[]',
  labor_hours REAL NOT NULL DEFAULT 0,
  cost REAL NOT NULL DEFAULT 0,
  downtime_hours REAL NOT NULL DEFAULT 0,
  sla_hours REAL NOT NULL DEFAULT 0,
  signed_by TEXT,
  source_ticket_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE pms (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(id),
  title TEXT NOT NULL,
  frequency TEXT NOT NULL,
  last_done TEXT NOT NULL,
  next_due TEXT NOT NULL,
  assignee_id TEXT NOT NULL REFERENCES team_members(id),
  checklist_json TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1,
  estimated_hours REAL NOT NULL DEFAULT 0,
  meter_interval REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE calibrations (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(id),
  standard TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  date TEXT NOT NULL,
  next_due TEXT NOT NULL,
  result TEXT NOT NULL,
  certificate TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE parts (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  stock REAL NOT NULL DEFAULT 0,
  min REAL NOT NULL DEFAULT 0,
  reorder_qty REAL NOT NULL DEFAULT 0,
  unit_cost REAL NOT NULL DEFAULT 0,
  location TEXT NOT NULL DEFAULT '',
  supplier_id TEXT NOT NULL REFERENCES vendors(id),
  unit TEXT NOT NULL DEFAULT 'ea',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE tickets (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(id),
  reported_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  issue TEXT NOT NULL,
  severity TEXT NOT NULL,
  status TEXT NOT NULL,
  work_order_id TEXT REFERENCES work_orders(id),
  updated_at TEXT NOT NULL
);

CREATE TABLE compliance_docs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  standard TEXT NOT NULL,
  owner TEXT NOT NULL,
  expiry TEXT,
  status TEXT NOT NULL,
  linked_device_id TEXT REFERENCES devices(id),
  version TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  at TEXT NOT NULL,
  type TEXT NOT NULL,
  href TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  team_member_id TEXT REFERENCES team_members(id) ON DELETE SET NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT
);

CREATE TABLE user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'light',
  compact INTEGER NOT NULL DEFAULT 0,
  active_site TEXT NOT NULL DEFAULT 'all',
  default_work_order_view TEXT NOT NULL DEFAULT 'list',
  updated_at TEXT NOT NULL
);

CREATE TABLE notification_reads (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notification_id TEXT NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  read_at TEXT NOT NULL,
  PRIMARY KEY (user_id, notification_id)
);

CREATE TABLE audit_events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail TEXT NOT NULL,
  type TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL
);

CREATE TABLE login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL COLLATE NOCASE,
  ip TEXT NOT NULL,
  at TEXT NOT NULL,
  success INTEGER NOT NULL
);

CREATE TABLE app_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  organization TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  timezone TEXT NOT NULL,
  notify_critical INTEGER NOT NULL DEFAULT 1,
  notify_pm INTEGER NOT NULL DEFAULT 1,
  notify_stock INTEGER NOT NULL DEFAULT 1,
  notify_contracts INTEGER NOT NULL DEFAULT 1,
  weekly_digest INTEGER NOT NULL DEFAULT 1,
  auto_assign INTEGER NOT NULL DEFAULT 1,
  require_signoff INTEGER NOT NULL DEFAULT 1,
  sla_critical REAL NOT NULL DEFAULT 4,
  sla_high REAL NOT NULL DEFAULT 8,
  sla_medium REAL NOT NULL DEFAULT 48,
  sla_low REAL NOT NULL DEFAULT 72,
  currency TEXT NOT NULL DEFAULT 'USD',
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expiry ON sessions(expires_at);
CREATE INDEX idx_audit_at ON audit_events(at);
CREATE INDEX idx_audit_actor ON audit_events(actor_user_id);
CREATE INDEX idx_devices_site ON devices(site_id);
CREATE INDEX idx_devices_vendor ON devices(vendor_id);
CREATE INDEX idx_work_orders_device ON work_orders(device_id);
CREATE INDEX idx_work_orders_status ON work_orders(status);
CREATE INDEX idx_work_orders_assignee ON work_orders(assignee_id);
CREATE INDEX idx_pms_device ON pms(device_id);
CREATE INDEX idx_calibrations_device ON calibrations(device_id);
CREATE INDEX idx_tickets_device ON tickets(device_id);
CREATE INDEX idx_compliance_device ON compliance_docs(linked_device_id);
CREATE INDEX idx_login_attempts_lookup ON login_attempts(email, ip, at);
CREATE INDEX idx_notification_reads_user ON notification_reads(user_id);
