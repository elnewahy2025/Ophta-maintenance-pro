import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import type { Role, SessionUser } from "../types";
import { getDb } from "./db";
import { AppError } from "./errors";
import { hashPassword, verifyPassword } from "./password";

export { hashPassword, verifyPassword };

const SESSION_HOURS = 8;
const REMEMBER_DAYS = 30;

export const SESSION_COOKIE = "irisops_session";

export type SessionRecord = {
  tokenHash: string;
  csrfToken: string;
  expiresAt: string;
  lastSeenAt: string;
  userId: string;
  name: string;
  email: string;
  role: Role;
  teamMemberId: string | null;
  clientId: string | null;
  active: boolean;
};

export type AuthContext = {
  user: SessionUser;
  tokenHash: string;
  expiresAt: string;
};

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function requestIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 80);
  return request.headers.get("x-real-ip")?.slice(0, 80) || "unknown";
}

export function isSecureRequest(request: NextRequest): boolean {
  if (process.env.IRISOPS_INSECURE_COOKIES === "1") return false;
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return request.nextUrl.protocol === "https:";
}

export function sessionCookie(token: string, maxAge: number, secure: boolean) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge
  };
}

export async function createSession(
  userId: string,
  options: { remember?: boolean; ip?: string; userAgent?: string }
): Promise<{ token: string; csrfToken: string; maxAge: number }> {
  const token = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(24).toString("base64url");
  const now = new Date();
  const maxAge = options.remember ? REMEMBER_DAYS * 24 * 60 * 60 : SESSION_HOURS * 60 * 60;
  const expiresAt = new Date(now.getTime() + maxAge * 1000).toISOString();
  getDb()
    .prepare(
      `INSERT INTO sessions (token_hash, user_id, csrf_token, created_at, expires_at, last_seen_at, ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      sha256(token),
      userId,
      csrfToken,
      now.toISOString(),
      expiresAt,
      now.toISOString(),
      options.ip ?? null,
      options.userAgent?.slice(0, 400) ?? null
    );
  return { token, csrfToken, maxAge };
}

function sessionQuery(): string {
  return `SELECT s.token_hash AS tokenHash, s.csrf_token AS csrfToken,
                 s.expires_at AS expiresAt, s.last_seen_at AS lastSeenAt,
                 u.id AS userId, u.name, u.email, u.role, u.team_member_id AS teamMemberId, u.client_id AS clientId, u.active
          FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ?`;
}

function toContext(record: SessionRecord): AuthContext {
  const user: SessionUser = {
    id: record.userId,
    name: record.name,
    email: record.email,
    role: record.role,
    teamMemberId: record.teamMemberId,
    clientId: record.clientId ?? null,
    initials: initials(record.name),
    csrfToken: record.csrfToken
  };
  return { user, tokenHash: record.tokenHash, expiresAt: record.expiresAt };
}

export function getSessionByToken(token: string | undefined | null): AuthContext | null {
  if (!token) return null;
  const record = getDb().prepare(sessionQuery()).get(sha256(token)) as SessionRecord | undefined;
  if (!record) return null;
  if (!record.active || new Date(record.expiresAt).getTime() <= Date.now()) {
    getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(record.tokenHash);
    return null;
  }
  const stale = Date.now() - new Date(record.lastSeenAt).getTime() > 5 * 60 * 1000;
  if (stale) {
    getDb()
      .prepare("UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?")
      .run(new Date().toISOString(), record.tokenHash);
  }
  return toContext(record);
}

export async function getSessionFromCookies(): Promise<AuthContext | null> {
  const store = await cookies();
  return getSessionByToken(store.get(SESSION_COOKIE)?.value);
}

export function getSessionFromRequest(request: NextRequest): AuthContext | null {
  return getSessionByToken(request.cookies.get(SESSION_COOKIE)?.value);
}

export function revokeSession(token: string | undefined | null): void {
  if (!token) return;
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
}

export function revokeUserSessions(userId: string, exceptTokenHash?: string): void {
  if (exceptTokenHash) {
    getDb()
      .prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?")
      .run(userId, exceptTokenHash);
  } else {
    getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  }
}

export function requireRole(context: AuthContext, roles: Role[]): void {
  if (!roles.includes(context.user.role)) {
    throw new AppError(403, "forbidden", "Your role does not allow this action.");
  }
}

export function assertCsrf(request: NextRequest, context: AuthContext): void {
  const supplied = request.headers.get("x-csrf-token") ?? "";
  const expected = context.user.csrfToken;
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))
  ) {
    throw new AppError(403, "csrf_failed", "Security token expired. Refresh the page and try again.");
  }
}

export function clearSessionCookie(response: NextResponse, secure: boolean): void {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0
  });
}

const WINDOW_MINUTES = 15;
const MAX_ATTEMPTS = 5;

export function loginLocked(email: string, ip: string): boolean {
  const cutoff = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS count FROM login_attempts
       WHERE email = ? AND ip = ? AND success = 0 AND at > ?`
    )
    .get(email.toLowerCase(), ip, cutoff) as { count: number };
  const ipRow = getDb()
    .prepare("SELECT COUNT(*) AS count FROM login_attempts WHERE ip = ? AND success = 0 AND at > ?")
    .get(ip, cutoff) as { count: number };
  return Number(row.count) >= MAX_ATTEMPTS || Number(ipRow.count) >= 30;
}

export function recordLoginAttempt(email: string, ip: string, success: boolean): void {
  const db = getDb();
  db.prepare("INSERT INTO login_attempts (email, ip, at, success) VALUES (?, ?, ?, ?)").run(
    email.toLowerCase(),
    ip,
    new Date().toISOString(),
    success ? 1 : 0
  );
  if (success) {
    db.prepare("DELETE FROM login_attempts WHERE email = ? AND ip = ? AND success = 0").run(
      email.toLowerCase(),
      ip
    );
  }
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60_000).toISOString();
  db.prepare("DELETE FROM login_attempts WHERE at < ?").run(cutoff);
}

export function cleanupExpiredSessions(): void {
  const cutoff = new Date().toISOString();
  getDb().prepare("DELETE FROM sessions WHERE expires_at <= ?").run(cutoff);
}
