import { createHash, randomUUID } from "node:crypto";
import type { AuditEvent } from "../types";
import { getDb } from "./db";

const GENESIS = "GENESIS";

type AuditInput = {
  actor: string;
  actorUserId?: string | null;
  action: string;
  target: string;
  detail: string;
  type: AuditEvent["type"];
  ip?: string | null;
  userAgent?: string | null;
  at?: string;
};

export function auditPayload(event: {
  id: string;
  at: string;
  actor: string;
  actorUserId?: string | null;
  action: string;
  target: string;
  detail: string;
  type: string;
  ip?: string | null;
  userAgent?: string | null;
}): string {
  return JSON.stringify([
    event.id,
    event.at,
    event.actor,
    event.actorUserId ?? "",
    event.action,
    event.target,
    event.detail,
    event.type,
    event.ip ?? "",
    event.userAgent ?? ""
  ]);
}

export function appendAudit(input: AuditInput): AuditEvent {
  const db = getDb();
  const last = db
    .prepare("SELECT hash FROM audit_events ORDER BY seq DESC LIMIT 1")
    .get() as { hash: string } | undefined;
  const at = input.at ?? new Date().toISOString();
  const event = {
    id: `AU-${randomUUID()}`,
    at,
    actor: input.actor,
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    target: input.target,
    detail: input.detail,
    type: input.type,
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null
  };
  const prevHash = last?.hash ?? GENESIS;
  const hash = createHash("sha256").update(prevHash).update(auditPayload(event)).digest("hex");
  db.prepare(
    `INSERT INTO audit_events
      (id, at, actor, actor_user_id, action, target, detail, type, ip, user_agent, prev_hash, hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    event.id,
    event.at,
    event.actor,
    event.actorUserId,
    event.action,
    event.target,
    event.detail,
    event.type,
    event.ip,
    event.userAgent,
    prevHash,
    hash
  );
  return {
    id: event.id,
    at: event.at,
    actor: event.actor,
    action: event.action,
    target: event.target,
    detail: event.detail,
    type: event.type
  };
}

export function listAudit(limit = 1000): AuditEvent[] {
  const rows = getDb()
    .prepare(
      `SELECT id, at, actor, action, target, detail, type
       FROM audit_events ORDER BY seq DESC LIMIT ?`
    )
    .all(limit) as AuditEvent[];
  return rows.map((row) => ({
    id: row.id,
    at: row.at,
    actor: row.actor,
    action: row.action,
    target: row.target,
    detail: row.detail,
    type: row.type
  }));
}

export type AuditVerification = {
  valid: boolean;
  checked: number;
  brokenAt: string | null;
};

export function verifyAuditChain(): AuditVerification {
  const rows = getDb()
    .prepare(
      `SELECT seq, id, at, actor, actor_user_id, action, target, detail, type, ip, user_agent, prev_hash, hash
       FROM audit_events ORDER BY seq ASC`
    )
    .all() as {
    seq: number;
    id: string;
    at: string;
    actor: string;
    actor_user_id: string | null;
    action: string;
    target: string;
    detail: string;
    type: string;
    ip: string | null;
    user_agent: string | null;
    prev_hash: string;
    hash: string;
  }[];

  let previous = GENESIS;
  for (const row of rows) {
    const expected = createHash("sha256")
      .update(previous)
      .update(
        auditPayload({
          id: row.id,
          at: row.at,
          actor: row.actor,
          actorUserId: row.actor_user_id,
          action: row.action,
          target: row.target,
          detail: row.detail,
          type: row.type,
          ip: row.ip,
          userAgent: row.user_agent
        })
      )
      .digest("hex");
    if (row.prev_hash !== previous || row.hash !== expected) {
      return { valid: false, checked: rows.length, brokenAt: row.id };
    }
    previous = row.hash;
  }
  return { valid: true, checked: rows.length, brokenAt: null };
}
