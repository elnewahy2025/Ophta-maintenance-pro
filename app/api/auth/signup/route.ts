import { randomUUID } from "node:crypto";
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
import { entityConfigs, insertEntity } from "@/lib/server/entities";
import { AppError } from "@/lib/server/errors";
import { assertSameOrigin, errorResponse, noStore, readJson } from "@/lib/server/http";
import { signupSchema } from "@/lib/server/schema";
import { ensureOrganizationSettings } from "@/lib/server/settings";
import { findUserByEmail, insertUser } from "@/lib/server/users";
import type { Client } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(400, "invalid_input", "Check the highlighted fields.", parsed.error.flatten());
    }
    const { company, name, email, phone, password } = parsed.data;
    if (findUserByEmail(email)) {
      throw new AppError(409, "email_taken", "An account with that email already exists. Sign in instead.");
    }

    const passwordHash = await hashPassword(password);
    const ip = requestIp(request);
    const userAgent = request.headers.get("user-agent") ?? null;
    const now = new Date().toISOString();

    let userId = "";
    let clientId = "";
    writeTransaction(() => {
      ensureOrganizationSettings();
      clientId = `cl-${randomUUID()}`;
      const client: Client = {
        id: clientId,
        name: company,
        contactName: name,
        email,
        phone,
        address: "",
        notes: "Self-registered client account"
      };
      insertEntity(entityConfigs.clients, client, now);
      userId = insertUser({
        name,
        email,
        role: "Client",
        passwordHash,
        clientId
      });
      // Provenance columns are intentionally not part of the shared Client entity.
      getDb()
        .prepare(
          "UPDATE clients SET created_by_user_id = ?, signup_source = 'self-signup', updated_at = ? WHERE id = ?"
        )
        .run(userId, now, clientId);
      appendAudit({
        actor: name,
        actorUserId: userId,
        action: "Created client account",
        target: clientId,
        detail: `${company} self-registered`,
        type: "create",
        ip,
        userAgent
      });
    });

    const session = await createSession(userId, {
      remember: true,
      ip,
      userAgent: userAgent ?? undefined
    });
    const response = NextResponse.json({ ok: true, user: { role: "Client" }, clientId });
    response.cookies.set(sessionCookie(session.token, session.maxAge, isSecureRequest(request)));
    return noStore(response);
  } catch (error) {
    return noStore(errorResponse(error));
  }
}
