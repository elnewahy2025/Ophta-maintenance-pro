import { NextRequest, NextResponse } from "next/server";
import { appendAudit } from "@/lib/server/audit";
import {
  createSession,
  hashPassword,
  isSecureRequest,
  requestIp,
  sessionCookie
} from "@/lib/server/auth";
import { getDb, writeTransaction } from "@/lib/server/db";
import { AppError } from "@/lib/server/errors";
import { assertSameOrigin, errorResponse, noStore, readJson } from "@/lib/server/http";
import { setupSchema } from "@/lib/server/schema";
import { seedOperationalData } from "@/lib/server/seed";
import { ensureOrganizationSettings } from "@/lib/server/settings";
import { countUsers, insertUser } from "@/lib/server/users";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    if (countUsers() > 0) {
      throw new AppError(409, "already_configured", "This workspace has already been set up. Sign in instead.");
    }
    const body = await readJson(request);
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(400, "invalid_input", "Check the highlighted fields.", parsed.error.flatten());
    }
    const { organization, name, email, password, seedSampleData } = parsed.data;
    const passwordHash = await hashPassword(password);
    const ip = requestIp(request);
    const userAgent = request.headers.get("user-agent") ?? null;

    let userId = "";
    writeTransaction(() => {
      if (countUsers() > 0) {
        throw new AppError(409, "already_configured", "This workspace has already been set up. Sign in instead.");
      }
      ensureOrganizationSettings({ organization, contactName: name });
      userId = insertUser({ name, email, role: "Admin", passwordHash });
      appendAudit({
        actor: name,
        actorUserId: userId,
        action: "Initialized workspace",
        target: "workspace",
        detail: `${organization} · first administrator account`,
        type: "create",
        ip,
        userAgent
      });
    });

    if (seedSampleData) {
      seedOperationalData({ includeAudit: true });
    }

    const session = await createSession(userId, {
      remember: false,
      ip,
      userAgent: userAgent ?? undefined
    });
    const response = NextResponse.json({ ok: true });
    response.cookies.set(sessionCookie(session.token, session.maxAge, isSecureRequest(request)));
    return noStore(response);
  } catch (error) {
    return noStore(errorResponse(error));
  }
}

export async function GET() {
  try {
    const db = getDb();
    db.prepare("SELECT 1").get();
    return noStore(
      NextResponse.json({ configured: countUsers() > 0 }, { headers: { "Cache-Control": "no-store" } })
    );
  } catch (error) {
    return noStore(errorResponse(error));
  }
}
