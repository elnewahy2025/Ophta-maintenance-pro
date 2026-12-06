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
