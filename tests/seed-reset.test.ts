import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

process.env.IRISOPS_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "irisops-reset-"));

test("restoring sample data keeps real clients and portal links", async () => {
  const { closeDb, getDb } = await import("../lib/server/db");
  const { insertEntity, entityConfigs } = await import("../lib/server/entities");
  const { insertUser } = await import("../lib/server/users");
  const { resetOperationalData } = await import("../lib/server/seed");

  resetOperationalData();

  const db = getDb();
  insertEntity(entityConfigs.clients, {
    id: "CL-real",
    name: "Real Eye Clinic",
    contactName: "Dr. Real",
    email: "real@clinic.example",
    phone: "+1 (555) 010-9000",
    address: "9 Real Street",
    notes: "Live account"
  });
  const userId = insertUser({
    name: "Real Portal User",
    email: "portal@real-clinic.example",
    role: "Client",
    passwordHash: "scrypt$16384$8$1$placeholder$placeholder",
    teamMemberId: null,
    clientId: "CL-real"
  });

  resetOperationalData();

  const client = db.prepare("SELECT name FROM clients WHERE id = ?").get("CL-real") as { name: string } | undefined;
  assert.equal(client?.name, "Real Eye Clinic");

  const user = db.prepare("SELECT client_id FROM users WHERE id = ?").get(userId) as { client_id: string | null };
  assert.equal(user.client_id, "CL-real");

  const sampleClient = db.prepare("SELECT name FROM clients WHERE id = ?").get("cl-acme") as { name: string } | undefined;
  assert.equal(sampleClient?.name, "ClearView Eye Institute");

  const sampleDevice = db.prepare("SELECT name FROM devices WHERE id = ?").get("AST-1001") as { name: string } | undefined;
  assert.equal(sampleDevice?.name, "Topcon SL-D701 Slit Lamp");

  closeDb();
});
