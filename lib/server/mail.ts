import nodemailer, { type Transporter } from "nodemailer";
import type { Ticket } from "../types";
import { getDb } from "./db";

type MailInput = {
  to: string[];
  subject: string;
  text: string;
  html?: string;
};

let cached: Transporter | null = null;

export function mailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function appUrl(): string {
  return (process.env.APP_URL || `http://localhost:${process.env.PORT || 3100}`).replace(/\/+$/, "");
}

function transporter(): Transporter | null {
  if (!mailConfigured()) return null;
  if (cached) return cached;
  cached = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || "false").toLowerCase() === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000
  });
  return cached;
}

export async function sendMail(input: MailInput): Promise<{ sent: boolean; error?: string }> {
  const client = transporter();
  const recipients = [...new Set(input.to.map((value) => value.trim().toLowerCase()).filter(Boolean))];
  if (!client || recipients.length === 0) {
    return { sent: false, error: client ? "no_recipients" : "not_configured" };
  }
  try {
    await client.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: recipients.join(", "),
      subject: input.subject,
      text: input.text,
      html: input.html ?? `<pre style="font-family:ui-sans-serif,system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(input.text)}</pre>`
    });
    return { sent: true };
  } catch (error) {
    console.error("Email notification failed", error);
    return { sent: false, error: error instanceof Error ? error.message : "send_failed" };
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function staffRecipients(): string[] {
  const rows = getDb()
    .prepare(
      `SELECT email FROM users
       WHERE active = 1 AND role IN ('Admin', 'Manager', 'Technician')
         AND email <> ''`
    )
    .all() as { email: string }[];
  return rows.map((row) => row.email);
}

function clientRecipients(clientId: string | null | undefined): string[] {
  if (!clientId) return [];
  const users = getDb()
    .prepare(
      `SELECT email FROM users
       WHERE active = 1 AND role = 'Client' AND client_id = ? AND email <> ''`
    )
    .all(clientId) as { email: string }[];
  const company = getDb().prepare("SELECT email FROM clients WHERE id = ?").get(clientId) as
    | { email: string }
    | undefined;
  return [...users.map((row) => row.email), company?.email ?? ""];
}

function ticketLine(ticket: Ticket): string {
  const equipment = ticket.equipmentName || ticket.assetTag || "Equipment not specified";
  return `${ticket.id} — ${ticket.title || ticket.issue.slice(0, 80)}\n${equipment}${ticket.location ? ` · ${ticket.location}` : ""}\nPriority: ${ticket.severity}`;
}

export async function emailNewTicket(ticket: Ticket): Promise<void> {
  const link = `${appUrl()}/tickets/${ticket.id}`;
  await sendMail({
    to: staffRecipients(),
    subject: `New service ticket ${ticket.id} — ${ticket.title}`,
    text: `A new service ticket was submitted.\n\n${ticketLine(ticket)}\n\nDescription:\n${ticket.issue}\n\nContact: ${ticket.contactName || ticket.reportedBy}${ticket.contactPhone ? ` · ${ticket.contactPhone}` : ""}\nOpen it: ${link}`,
    html: `<div style="font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.55;color:#0f172a">
      <h2 style="margin:0 0 8px;font-size:18px">New service ticket ${escapeHtml(ticket.id)}</h2>
      <p style="margin:0 0 4px"><strong>${escapeHtml(ticket.title)}</strong></p>
      <p style="margin:0 0 12px;color:#475569">${escapeHtml(ticket.equipmentName || ticket.assetTag || "Equipment not specified")}${ticket.location ? ` · ${escapeHtml(ticket.location)}` : ""} · ${escapeHtml(ticket.severity)} priority</p>
      <pre style="white-space:pre-wrap;background:#f1f5f9;padding:12px;border-radius:8px">${escapeHtml(ticket.issue)}</pre>
      <p style="margin:12px 0">Contact: ${escapeHtml(ticket.contactName || ticket.reportedBy)}${ticket.contactPhone ? ` · ${escapeHtml(ticket.contactPhone)}` : ""}</p>
      <p style="margin:0"><a href="${link}" style="color:#0e7c86;font-weight:600">Open ticket ${escapeHtml(ticket.id)}</a></p>
    </div>`
  });
}

export async function emailClientReply(ticket: Ticket): Promise<void> {
  const link = `${appUrl()}/portal/tickets/${ticket.id}`;
  await sendMail({
    to: clientRecipients(ticket.clientId),
    subject: `Update on service ticket ${ticket.id} — ${ticket.title}`,
    text: `Your service ticket has an update.\n\n${ticketLine(ticket)}\nStatus: ${ticket.status}\n\nView the conversation: ${link}`,
    html: `<div style="font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.55;color:#0f172a">
      <h2 style="margin:0 0 8px;font-size:18px">Update on ${escapeHtml(ticket.id)}</h2>
      <p style="margin:0 0 4px"><strong>${escapeHtml(ticket.title)}</strong></p>
      <p style="margin:0 0 12px;color:#475569">Status: ${escapeHtml(ticket.status)}</p>
      <p style="margin:0"><a href="${link}" style="color:#0e7c86;font-weight:600">View the conversation</a></p>
    </div>`
  });
}

export async function emailStaffReply(ticket: Ticket, author: string, body: string): Promise<void> {
  const link = `${appUrl()}/tickets/${ticket.id}`;
  await sendMail({
    to: staffRecipients(),
    subject: `Client replied on ${ticket.id} — ${ticket.title}`,
    text: `${author} replied on ${ticket.id}.\n\n${body}\n\nOpen it: ${link}`,
    html: `<div style="font-family:ui-sans-serif,system-ui,sans-serif;line-height:1.55;color:#0f172a">
      <h2 style="margin:0 0 8px;font-size:18px">Client replied on ${escapeHtml(ticket.id)}</h2>
      <p style="margin:0 0 12px;color:#475569">${escapeHtml(author)}</p>
      <pre style="white-space:pre-wrap;background:#f1f5f9;padding:12px;border-radius:8px">${escapeHtml(body)}</pre>
      <p style="margin:12px 0 0"><a href="${link}" style="color:#0e7c86;font-weight:600">Open ticket</a></p>
    </div>`
  });
}
