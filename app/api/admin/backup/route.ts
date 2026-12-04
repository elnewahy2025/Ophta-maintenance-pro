import { NextRequest, NextResponse } from "next/server";
import { appendAudit } from "@/lib/server/audit";
import { requestIp } from "@/lib/server/auth";
import { exportWorkspace } from "@/lib/server/backup";
import { AppError } from "@/lib/server/errors";
import { errorResponse, noStore, requireSession } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = requireSession(request);
    if (session.user.role !== "Admin") {
      throw new AppError(403, "forbidden", "Only administrators can export a full backup.");
    }
    const exported = exportWorkspace();
    appendAudit({
      actor: session.user.name,
      actorUserId: session.user.id,
      action: "Exported workspace backup",
      target: "workspace",
      detail: "Full JSON data export",
      type: "export",
      ip: requestIp(request),
      userAgent: request.headers.get("user-agent")
    });
    const stamp = new Date().toISOString().slice(0, 10);
    return noStore(
      new NextResponse(JSON.stringify(exported, null, 2), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="irisops-backup-${stamp}.json"`
        }
      })
    );
  } catch (error) {
    return noStore(errorResponse(error));
  }
}
