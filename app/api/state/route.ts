import { NextRequest, NextResponse } from "next/server";
import { getAppState } from "@/lib/server/state";
import { errorResponse, noStore, requireSession } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = requireSession(request);
    return noStore(NextResponse.json({ state: getAppState(session.user), user: session.user }));
  } catch (error) {
    return noStore(errorResponse(error));
  }
}
