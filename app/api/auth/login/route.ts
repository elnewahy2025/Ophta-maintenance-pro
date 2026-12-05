import { NextRequest, NextResponse } from "next/server";
import { appendAudit } from "@/lib/server/audit";
import {
  createSession,
  isSecureRequest,
  loginLocked,
  recordLoginAttempt,
  requestIp,
  sessionCookie,
  verifyPassword
} from "@/lib/server/auth";
import { findUserByEmail, touchLastLogin } from "@/lib/server/users";
import { AppError } from "@/lib/server/errors";
import { assertSameOrigin, errorResponse, noStore, readJson } from "@/lib/server/http";
import { loginSchema } from "@/lib/server/schema";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(400, "invalid_input", "Enter a valid email address and password.");
    }
    const { email, password, remember } = parsed.data;
    const ip = requestIp(request);
    if (loginLocked(email, ip)) {
      throw new AppError(
        429,
        "rate_limited",
        "Too many failed attempts. Wait 15 minutes before trying again."
      );
    }

    const user = findUserByEmail(email);
    const valid = user ? await verifyPassword(password, user.password_hash) : false;
    if (!user || !valid) {
      recordLoginAttempt(email, ip, false);
      throw new AppError(401, "invalid_credentials", "Email or password is incorrect.");
    }
    if (!user.active) {
      recordLoginAttempt(email, ip, false);
      throw new AppError(403, "account_disabled", "This account has been disabled.");
    }

    recordLoginAttempt(email, ip, true);
    touchLastLogin(user.id);
    const session = await createSession(user.id, {
      remember,
      ip,
      userAgent: request.headers.get("user-agent") ?? undefined
    });
    appendAudit({
      actor: user.name,
      actorUserId: user.id,
      action: "Signed in",
      target: "workspace",
      detail: "Credential sign-in",
      type: "login",
      ip,
      userAgent: request.headers.get("user-agent")
    });

    const response = NextResponse.json({ ok: true, user: { role: user.role } });
    response.cookies.set(sessionCookie(session.token, session.maxAge, isSecureRequest(request)));
    return noStore(response);
  } catch (error) {
    return noStore(errorResponse(error));
  }
}
