import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { AuthContext } from "../lib/server/auth";

process.env.IRISOPS_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "irisops-commands-"));

function context(role: AuthContext["user"]["role"]): AuthContext {
  return {
    user: {
      id: `USR-${role}`,
      name: `${role} Tester`,
      email: `${role.toLowerCase()}@example.test`,
      role,
      teamMemberId: null,
    clientId: null,
      initials: "TT",
      csrfToken: "test-csrf"
    },
    tokenHash: "test-token",
    expiresAt: new Date(Date.now() + 60_000).toISOString()
  };
}

const workOrderPayload = {
  title: "Laser calibration check",
  type: "Calibration" as const,
  deviceId: "AST-1001",
  priority: "High" as const,
  status: "Open" as const,
  assigneeId: "TM-01",
  dueAt: "2026-12-31"
};

test("commands enforce roles, persist records, and append to the audit chain", async () => {
  const { seedOperationalData } = await import("../lib/server/seed");
  const { executeCommand } = await import("../lib/server/commands");
  const { commandSchema } = await import("../lib/server/schema");
  const { verifyAuditChain } = await import("../lib/server/audit");
  const { closeDb, getDb } = await import("../lib/server/db");

  seedOperationalData({ includeAudit: true });

  const create = commandSchema.parse({ type: "workOrder.create", payload: workOrderPayload });

  await assert.rejects(
    () => executeCommand(context("Viewer"), create),
    /role does not allow/i
  );

  const created = await executeCommand(context("Technician"), create);
  assert.match(created.resultId ?? "", /^WO-\d+$/);

  const row = getDb()
    .prepare("SELECT title, status, priority FROM work_orders WHERE id = ?")
    .get(created.resultId) as { title: string; status: string; priority: string };
  assert.equal(row.title, workOrderPayload.title);
  assert.equal(row.status, "Open");
  assert.equal(row.priority, "High");

  const complete = commandSchema.parse({ type: "workOrder.complete", id: created.resultId });
  await executeCommand(context("Technician"), complete);
  const completed = getDb()
    .prepare("SELECT status, signed_by FROM work_orders WHERE id = ?")
    .get(created.resultId) as { status: string; signed_by: string };
  assert.equal(completed.status, "Completed");
  assert.equal(completed.signed_by, "Technician Tester");

  const chain = verifyAuditChain();
  assert.equal(chain.valid, true);
  assert.ok(chain.checked >= 2);

  closeDb();
});

test("partial update schemas never inject create-time defaults", async () => {
  const { ticketUpdateSchema, deviceUpdateSchema, pmUpdateSchema } = await import("../lib/server/schema");

  assert.deepEqual(ticketUpdateSchema.parse({ assigneeId: "TM-02" }), { assigneeId: "TM-02" });
  assert.deepEqual(ticketUpdateSchema.parse({ status: "Acknowledged" }), { status: "Acknowledged" });
  assert.deepEqual(deviceUpdateSchema.parse({ status: "Fault" }), { status: "Fault" });
  assert.deepEqual(pmUpdateSchema.parse({ active: false }), { active: false });
});

test("clients register their own devices and only change personal settings", async () => {
  const { executeCommand } = await import("../lib/server/commands");
  const { commandSchema } = await import("../lib/server/schema");
  const { closeDb, getDb } = await import("../lib/server/db");
  const { insertUser } = await import("../lib/server/users");

  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR REPLACE INTO clients (id, name, contact_name, email, phone, address, notes, created_at, updated_at)
     VALUES ('cl-test', 'Test Client', 'Tess Client', 'tess@example.test', '', '', '', ?, ?)`
  ).run(now, now);

  const userId = insertUser({
    name: "Tess Client",
    email: "tess.client@example.test",
    role: "Client",
    passwordHash: "not-used",
    clientId: "cl-test"
  });
  const client: AuthContext = {
    ...context("Client"),
    user: { ...context("Client").user, id: userId, clientId: "cl-test" }
  };

  const create = commandSchema.parse({
    type: "device.create",
    payload: {
      name: "Client slit lamp",
      manufacturer: "Topcon",
      model: "SL-D701",
      serial: "SN-77821",
      category: "Slit Lamp Biomicroscope",
      location: "Clinic room 2",
      warrantyEnd: "2027-06-01"
    }
  });
  const created = await executeCommand(client, create);
  assert.match(created.resultId ?? "", /^AST-\d+$/);

  const row = db
    .prepare("SELECT client_id, name, status, next_pm, vendor_id, department FROM devices WHERE id = ?")
    .get(created.resultId) as {
    client_id: string;
    name: string;
    status: string;
    next_pm: string;
    vendor_id: string;
    department: string;
  };
  assert.equal(row.client_id, "cl-test");
  assert.equal(row.name, "Client slit lamp");
  assert.equal(row.status, "Operational");
  assert.equal(row.department, "Clinic room 2");
  assert.equal(row.next_pm, "");
  assert.ok(row.vendor_id.length > 0);
  const vendor = db.prepare("SELECT name FROM vendors WHERE id = ?").get(row.vendor_id) as { name: string };
  assert.equal(vendor.name, "Client supplied equipment");

  // Staff cannot use the lightweight client payload.
  await assert.rejects(
    () =>
      executeCommand(
        context("Technician"),
        commandSchema.parse({ type: "device.create", payload: { name: "Only a name" } })
      ),
    /check the asset details/i
  );

  // Clients still cannot edit assets or rewrite organization settings.
  await assert.rejects(
    () =>
      executeCommand(
        client,
        commandSchema.parse({ type: "device.update", id: created.resultId, patch: { name: "Renamed" } })
      ),
    /client portal accounts|cannot perform/i
  );
  await assert.rejects(
    () => executeCommand(client, commandSchema.parse({ type: "settings.update", patch: { simpleMode: false } })),
    /role does not allow/i
  );

  // Personal preferences, including theme, are allowed.
  await executeCommand(client, commandSchema.parse({ type: "settings.update", patch: { theme: "dark" } }));
  const prefs = db.prepare("SELECT theme FROM user_preferences WHERE user_id = ?").get(userId) as { theme: string };
  assert.equal(prefs.theme, "dark");

  // A ticket that only carries the typed asset tag still links to the client's
  // registered device, so conversion cannot fork a duplicate asset.
  const tag = db.prepare("SELECT tag FROM devices WHERE id = ?").get(created.resultId) as { tag: string };
  const ticket = await executeCommand(
    client,
    commandSchema.parse({
      type: "ticket.create",
      payload: {
        title: "Conveyor slipping",
        reportedBy: "Tess Client",
        issue: "Belt slips under load.",
        severity: "High",
        assetTag: tag.tag
      }
    })
  );
  const devicesBefore = (db.prepare("SELECT COUNT(*) AS n FROM devices").get() as { n: number }).n;
  const converted = await executeCommand(
    context("Technician"),
    commandSchema.parse({ type: "ticket.convert", id: ticket.resultId })
  );
  const order = db
    .prepare("SELECT device_id FROM work_orders WHERE id = ?")
    .get(converted.resultId) as { device_id: string };
  assert.equal(order.device_id, created.resultId);
  const devicesAfter = (db.prepare("SELECT COUNT(*) AS n FROM devices").get() as { n: number }).n;
  assert.equal(devicesAfter, devicesBefore);

  closeDb();
});

test("admins, managers and technicians can register ophthalmic assets", async () => {
  const { executeCommand } = await import("../lib/server/commands");
  const { commandSchema } = await import("../lib/server/schema");
  const { closeDb, getDb } = await import("../lib/server/db");

  const db = getDb();
  const site = db.prepare("SELECT id FROM sites LIMIT 1").get() as { id: string };
  const vendor = db.prepare("SELECT id FROM vendors LIMIT 1").get() as { id: string };

  const assetPayload = (role: string) => ({
    name: `${role} slit lamp`,
    manufacturer: "Topcon",
    model: "SL-D701",
    serial: `SN-${role}-1`,
    category: "Slit Lamp Biomicroscope",
    siteId: site.id,
    department: "Clinic 1",
    status: "Operational" as const,
    criticality: "High" as const,
    purchaseDate: "2026-01-01",
    warrantyEnd: "2029-01-01",
    amcEnd: "2028-01-01",
    lastPm: null,
    nextPm: "2026-06-01",
    usageHours: 0,
    purchaseValue: 18000,
    vendorId: vendor.id
  });

  for (const role of ["Admin", "Manager", "Technician"] as const) {
    const created = await executeCommand(
      context(role),
      commandSchema.parse({ type: "device.create", payload: assetPayload(role) })
    );
    assert.match(created.resultId ?? "", /^AST-\d+$/);
    const row = db.prepare("SELECT category FROM devices WHERE id = ?").get(created.resultId) as { category: string };
    assert.equal(row.category, "Slit Lamp Biomicroscope");
  }

  await assert.rejects(
    () => executeCommand(context("Viewer"), commandSchema.parse({ type: "device.create", payload: assetPayload("Viewer") })),
    /role does not allow/i
  );

  closeDb();
});

test("viewers cannot delete work orders and admins can manage users", async () => {
  const { executeCommand } = await import("../lib/server/commands");
  const { commandSchema } = await import("../lib/server/schema");
  const { countUsers } = await import("../lib/server/users");
  const { closeDb } = await import("../lib/server/db");

  const remove = commandSchema.parse({ type: "workOrder.delete", id: "WO-4031" });
  await assert.rejects(
    () => executeCommand(context("Viewer"), remove),
    /role does not allow/i
  );

  const before = countUsers();
  const createUser = commandSchema.parse({
    type: "user.create",
    payload: {
      name: "New Technician",
      email: "new.tech@example.test",
      role: "Technician",
      password: "LongEnough123"
    }
  });
  const created = await executeCommand(context("Admin"), createUser);
  assert.match(created.resultId ?? "", /^USR-/);
  assert.equal(countUsers(), before + 1);

  closeDb();
});
