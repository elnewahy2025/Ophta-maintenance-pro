-- Simple client ticket workflow: self-signup clients, detailed tickets, threaded replies,
-- photo attachments, assignees, and a hide/unhide switch for the rest of the workspace.

-- 1. Rebuild tickets so a client can submit one before any asset exists.
CREATE TABLE tickets_new (
  id TEXT PRIMARY KEY,
  device_id TEXT REFERENCES devices(id) ON DELETE SET NULL,
  reported_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  issue TEXT NOT NULL,
  severity TEXT NOT NULL,
  status TEXT NOT NULL,
  work_order_id TEXT REFERENCES work_orders(id),
  updated_at TEXT NOT NULL,
  client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General',
  equipment_name TEXT NOT NULL DEFAULT '',
  asset_tag TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  preferred_visit TEXT NOT NULL DEFAULT '',
  started_at TEXT NOT NULL DEFAULT '',
  downtime_impact TEXT NOT NULL DEFAULT '',
  safety_notes TEXT NOT NULL DEFAULT '',
  access_notes TEXT NOT NULL DEFAULT '',
  assignee_id TEXT REFERENCES team_members(id) ON DELETE SET NULL,
  reporter_user_id TEXT REFERENCES users(id) ON DELETE SET NULL
);

INSERT INTO tickets_new (
  id, device_id, reported_by, created_at, issue, severity, status,
  work_order_id, updated_at, client_id
)
SELECT
  id, device_id, reported_by, created_at, issue, severity, status,
  work_order_id, updated_at, client_id
FROM tickets;

UPDATE tickets_new SET title = substr(issue, 1, 120) WHERE title = '';

DROP TABLE tickets;
ALTER TABLE tickets_new RENAME TO tickets;

CREATE INDEX IF NOT EXISTS idx_tickets_device ON tickets(device_id);
CREATE INDEX IF NOT EXISTS idx_tickets_client ON tickets(client_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_assignee ON tickets(assignee_id);

-- 2. Threaded conversation. visibility = 'client' is visible to the customer,
--    'internal' is staff-only.
CREATE TABLE IF NOT EXISTS ticket_messages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  body TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'client',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages(ticket_id, created_at);

-- 3. Photos submitted with a ticket. Compressed client-side, stored as data URLs.
CREATE TABLE IF NOT EXISTS ticket_attachments (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  data_url TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ticket_attachments_ticket ON ticket_attachments(ticket_id, created_at);

-- 4. Simple workflow switch and signup provenance.
ALTER TABLE app_settings ADD COLUMN simple_mode INTEGER NOT NULL DEFAULT 1;
ALTER TABLE clients ADD COLUMN created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE clients ADD COLUMN signup_source TEXT NOT NULL DEFAULT '';
