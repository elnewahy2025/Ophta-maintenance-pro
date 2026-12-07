import { NextRequest, NextResponse } from "next/server";
import { requestIp } from "@/lib/server/auth";
import { executeCommand } from "@/lib/server/commands";
import { AppError } from "@/lib/server/errors";
import { errorResponse, noStore, readJson, requireSession } from "@/lib/server/http";
import { commandSchema } from "@/lib/server/schema";
import { getAppState } from "@/lib/server/state";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = requireSession(request, { csrf: true });
    const body = await readJson(request);
    const parsed = commandSchema.safeParse(body);
    if (!parsed.success) {
      const first = parsed.error.issues[0]?.message;
      const detail = first && first !== "Invalid input" ? ` ${first}.` : "";
      throw new AppError(400, "invalid_command", `The requested change is not valid.${detail}`, parsed.error.flatten());
    }
    const result = await executeCommand(session, parsed.data, {
      ip: requestIp(request),
      userAgent: request.headers.get("user-agent")
    });
    return noStore(
      NextResponse.json({ ok: true, resultId: result.resultId ?? null, state: getAppState(session.user) })
    );
  } catch (error) {
    return noStore(errorResponse(error));
  }
}
