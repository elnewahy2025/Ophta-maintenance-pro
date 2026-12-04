import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

process.env.IRISOPS_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "irisops-audit-"));

test("audit chain verifies and detects tampering", async () => {
  const { appendAudit, verifyAuditChain } = await import("../lib/server/audit");
  const { closeDb, getDb } = await import("../lib/server/db");

  const first = appendAudit({
    actor: "Tester",
    action: "Created work order",
    target: "WO-1",
    detail: "Initial record",
    type: "create"
  });
  appendAudit({
    actor: "Tester",
    action: "Updated work order",
    target: "WO-1",
    detail: "Second record",
    type: "update"
  });
  appendAudit({
    actor: "Tester",
    action: "Completed work order",
    target: "WO-1",
    detail: "Third record",
    type: "complete"
  });

  const valid = verifyAuditChain();
  assert.equal(valid.valid, true);
  assert.equal(valid.checked, 3);
  assert.equal(valid.brokenAt, null);

  getDb().prepare("UPDATE audit_events SET detail = ? WHERE id = ?").run("Tampered record", first.id);
  const tampered = verifyAuditChain();
  assert.equal(tampered.valid, false);
  assert.equal(tampered.brokenAt, first.id);

  closeDb();
});
