import { randomUUID } from "node:crypto";
import type {
  Role,
  Ticket,
  TicketAttachment,
  TicketDetail,
  TicketMessage,
  TicketSeverity,
  TicketWorkOrderSummary
} from "../types";
import type { AuthContext } from "./auth";
import { getDb } from "./db";
import { entityConfigs, findEntity } from "./entities";
import { AppError } from "./errors";

type MessageRow = {
  id: string;
  ticket_id: string;
  author_user_id: string | null;
  author_name: string;
  author_role: Role;
  body: string;
  visibility: "client" | "internal";
  created_at: string;
};

type AttachmentRow = {
  id: string;
  filename: string;
  mime: string;
  size: number;
  data_url: string;
  created_at: string;
};

export function ticketClientId(ticket: Ticket): string | null {
  if (ticket.clientId) return ticket.clientId;
  if (ticket.deviceId) {
    return findEntity(entityConfigs.devices, ticket.deviceId)?.clientId ?? null;
  }
  return null;
}

export function canAccessTicket(context: AuthContext, ticket: Ticket): boolean {
  if (context.user.role !== "Client") return true;
  const clientId = context.user.clientId;
  if (!clientId) return false;
  return ticketClientId(ticket) === clientId;
}

export function requireTicket(context: AuthContext, id: string): Ticket {
  const ticket = findEntity(entityConfigs.tickets, id);
  if (!ticket) throw new AppError(404, "not_found", "Ticket not found.");
  if (!canAccessTicket(context, ticket)) {
    throw new AppError(403, "forbidden", "This ticket belongs to another account.");
  }
  return ticket;
}

export function listTicketMessages(ticketId: string, includeInternal: boolean): TicketMessage[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM ticket_messages
       WHERE ticket_id = ?${includeInternal ? "" : " AND visibility = 'client'"}
       ORDER BY created_at ASC`
    )
    .all(ticketId) as MessageRow[];
  return rows.map((row) => ({
    id: row.id,
    ticketId: row.ticket_id,
    authorUserId: row.author_user_id,
    authorName: row.author_name,
    authorRole: row.author_role,
    body: row.body,
    visibility: row.visibility,
    createdAt: row.created_at
  }));
}

export function listTicketAttachments(ticketId: string): TicketAttachment[] {
  const rows = getDb()
    .prepare(
      `SELECT id, filename, mime, size, data_url, created_at
       FROM ticket_attachments WHERE ticket_id = ? ORDER BY created_at ASC`
    )
    .all(ticketId) as AttachmentRow[];
  return rows.map((row) => ({
    id: row.id,
    filename: row.filename,
    mime: row.mime,
    size: Number(row.size),
    dataUrl: row.data_url,
    createdAt: row.created_at
  }));
}

export function getTicketDetail(context: AuthContext, id: string): TicketDetail {
  const ticket = requireTicket(context, id);
  const assigneeName = ticketAssigneeName(ticket);
  const workOrder = ticket.workOrderId
    ? findEntity(entityConfigs.workOrders, ticket.workOrderId)
    : null;
  const summary: TicketWorkOrderSummary | null = workOrder
    ? {
        id: workOrder.id,
        status: workOrder.status,
        priority: workOrder.priority,
        dueAt: workOrder.dueAt,
        assigneeName:
          findEntity(entityConfigs.team, workOrder.assigneeId)?.name ?? workOrder.assigneeId,
        checklistDone: workOrder.checklist.filter((item) => item.done).length,
        checklistTotal: workOrder.checklist.length,
        completedAt: workOrder.completedAt
      }
    : null;
  const client = ticket.clientId ? findEntity(entityConfigs.clients, ticket.clientId) : null;

  return {
    ticket,
    messages: listTicketMessages(id, context.user.role !== "Client"),
    attachments: listTicketAttachments(id),
    clientName: client?.name ?? "",
    assigneeName,
    workOrder: summary
  };
}

export function insertTicketMessage(input: {
  ticketId: string;
  authorUserId: string | null;
  authorName: string;
  authorRole: Role;
  body: string;
  visibility: "client" | "internal";
}): string {
  const id = `MSG-${randomUUID()}`;
  getDb()
    .prepare(
      `INSERT INTO ticket_messages
        (id, ticket_id, author_user_id, author_name, author_role, body, visibility, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      input.ticketId,
      input.authorUserId,
      input.authorName,
      input.authorRole,
      input.body,
      input.visibility,
      new Date().toISOString()
    );
  return id;
}

export function insertTicketAttachment(input: {
  ticketId: string;
  filename: string;
  mime: string;
  size: number;
  dataUrl: string;
}): string {
  const id = `ATT-${randomUUID()}`;
  getDb()
    .prepare(
      `INSERT INTO ticket_attachments
        (id, ticket_id, filename, mime, size, data_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      input.ticketId,
      input.filename.slice(0, 200),
      input.mime,
      input.size,
      input.dataUrl,
      new Date().toISOString()
    );
  return id;
}

export function severityRank(severity: TicketSeverity): number {
  return { Critical: 0, High: 1, Medium: 2, Low: 3 }[severity] ?? 4;
}

export function ticketAssigneeName(ticket: Ticket): string {
  if (!ticket.assigneeId) return "Unassigned";
  const member = findEntity(entityConfigs.team, ticket.assigneeId);
  return member?.name ?? ticket.assigneeId;
}
