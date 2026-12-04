import { NextRequest, NextResponse } from "next/server";
import { appendAudit } from "@/lib/server/audit";
import {
  clearSessionCookie,
  getSessionFromRequest,
  isSecureRequest,
  requestIp,
  revokeSession,
  SESSION_COOKIE
} from "@/lib/server/auth";
import { errorResponse, noStore } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = getSessionFromRequest(request);
    if (session) {
      appendAudit({
        actor: session.user.name,
        actorUserId: session.user.id,
        action: "Signed out",
        target: "workspace",
        detail: "Session ended",
        type: "login",
        ip: requestIp(request),
        userAgent: request.headers.get("user-agent")
      });
    }
    revokeSession(request.cookies.get(SESSION_COOKIE)?.value);
    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response, isSecureRequest(request));
    return noStore(response);
  } catch (error) {
    return noStore(errorResponse(error));
  }
}
