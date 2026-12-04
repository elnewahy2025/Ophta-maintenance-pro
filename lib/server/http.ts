import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest, assertCsrf, type AuthContext } from "./auth";
import { AppError, isAppError } from "./errors";

export function errorResponse(error: unknown): NextResponse {
  if (isAppError(error)) {
    return NextResponse.json(
      { error: error.code, message: error.message, details: error.details ?? null },
      { status: error.status }
    );
  }
  console.error("Unhandled API error", error);
  return NextResponse.json(
    { error: "internal_error", message: "Something went wrong. Try again." },
    { status: 500 }
  );
}

export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get("origin");
  if (!origin) return;
  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new AppError(403, "bad_origin", "Request origin is not allowed.");
  }
  const host = request.headers.get("host");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const allowed = new Set([host, forwardedHost].filter(Boolean));
  if (!allowed.has(originUrl.host)) {
    throw new AppError(403, "bad_origin", "Request origin is not allowed.");
  }
}

export function requireSession(request: NextRequest, options: { csrf?: boolean } = {}): AuthContext {
  const session = getSessionFromRequest(request);
  if (!session) {
    throw new AppError(401, "unauthenticated", "Sign in to continue.");
  }
  if (options.csrf) {
    assertCsrf(request, session);
  }
  return session;
}

export async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(400, "invalid_json", "Request body must be valid JSON.");
  }
}

export function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}
