import { NextRequest, NextResponse } from "next/server";
import { errorResponse, noStore, requireSession } from "@/lib/server/http";
import { getTicketDetail } from "@/lib/server/tickets";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = requireSession(request);
    const { id } = await params;
    return noStore(NextResponse.json({ detail: getTicketDetail(session, id) }));
  } catch (error) {
    return noStore(errorResponse(error));
  }
}
