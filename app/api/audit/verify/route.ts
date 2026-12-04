import { NextRequest, NextResponse } from "next/server";
import { verifyAuditChain } from "@/lib/server/audit";
import { AppError } from "@/lib/server/errors";
import { errorResponse, noStore, requireSession } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = requireSession(request);
    if (session.user.role !== "Admin" && session.user.role !== "Manager") {
      throw new AppError(403, "forbidden", "Your role cannot verify the audit trail.");
    }
    return noStore(NextResponse.json(verifyAuditChain()));
  } catch (error) {
    return noStore(errorResponse(error));
  }
}
