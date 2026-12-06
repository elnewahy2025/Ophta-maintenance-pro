import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/server/auth";
import { renderPdfTable } from "@/lib/server/pdf";
import { getAppState } from "@/lib/server/state";
import { fmtDate, daysBetween } from "@/lib/utils";

export const runtime = "nodejs";

function safeName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80) || "report";
}

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session) return NextResponse.json({ error: { code: "unauthorized", message: "Sign in required." } }, { status: 401 });

  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: { code: "invalid_json", message: "Invalid JSON." } }, { status: 400 }); }

  const report = String(body?.report || "");
  const state = getAppState(session.user);
  const clientName = (id?: string | null) => state.clients.find((c) => c.id === id)?.name || (id ?? "");
  const siteName = (id: string) => state.sites.find((s) => s.id === id)?.name || id;
  const vendorName = (id: string) => state.vendors.find((v) => v.id === id)?.name || id;
  const deviceName = (id?: string | null) => (id ? state.devices.find((d) => d.id === id)?.name || id : "");
  const deviceTag = (id?: string | null) => (id ? state.devices.find((d) => d.id === id)?.tag || id : "");
  const memberName = (id: string) => state.team.find((m) => m.id === id)?.name || id;
  const org = state.settings.organization || "Optra Maintenance";

  let doc: any;
  switch (report) {
    case "devices": {
      const rows = state.devices.map((d) => [d.tag, d.name, d.category, d.status, d.criticality, siteName(d.siteId), clientName(d.clientId), fmtDate(d.nextPm), d.serial]);
      doc = { title: "Asset Register", subtitle: org, columns: ["Tag","Device","Category","Status","Criticality","Site","Client","Next PM","Serial"], rows, landscape: true };
      break;
    }
    case "pm": {
      const rows = state.pms.map((p) => [deviceName(p.deviceId), p.title, p.frequency, fmtDate(p.lastDone), fmtDate(p.nextDue), memberName(p.assigneeId), String(p.checklist.length)]);
      doc = { title: "Preventive Maintenance Schedule", subtitle: org, columns: ["Device","Schedule","Frequency","Last Done","Next Due","Assigned To","Checklist Items"], rows, landscape: true };
      break;
    }
    case "work-orders": {
      const rows = state.workOrders.map((w) => [w.id, w.title, deviceName(w.deviceId), w.type, w.priority, w.status, memberName(w.assigneeId), fmtDate(w.dueAt), w.clientId ? clientName(w.clientId) : ""]);
      doc = { title: "Work Orders Report", subtitle: org, columns: ["ID","Title","Device","Type","Priority","Status","Assignee","Due","Client"], rows, landscape: true };
      break;
    }
    case "work-order": {
      const id = String(body?.id || "");
      const wo = state.workOrders.find((w) => w.id === id);
      if (!wo) return NextResponse.json({ error: { code: "not_found", message: "Work order not found." } }, { status: 404 });
      const dev = state.devices.find((d) => d.id === wo.deviceId);
      const client = state.clients.find((c) => c.id === (wo.clientId || dev?.clientId));
      const meta = [
        { label: "Work Order", value: wo.id },
        { label: "Status", value: wo.status },
        { label: "Priority", value: wo.priority },
        { label: "Type", value: wo.type },
        { label: "Device", value: dev ? (dev.tag + " - " + dev.name) : wo.deviceId },
        { label: "Client", value: client?.name || "-" },
        { label: "Assignee", value: memberName(wo.assigneeId) },
        { label: "Due", value: fmtDate(wo.dueAt) },
        { label: "Completed", value: wo.completedAt ? fmtDate(wo.completedAt) : "-" },
        { label: "Labor", value: String(wo.laborHours) + " h" },
        { label: "Cost", value: String(wo.cost) },
      ];
      const rows: any[] = [
        ["Description", wo.description || "-"],
        ...wo.checklist.map((c: any, i: number) => ["Checklist " + (i + 1), (c.done ? "[x] " : "[ ] ") + c.label]),
        ...wo.parts.map((p: any, i: number) => ["Part " + (i + 1), p.partId + " x " + p.qty]),
        ["Signed by", wo.signedBy || "-"],
      ];
      doc = { title: "Service Report - " + wo.id, subtitle: org, columns: ["Field", "Value"], rows, meta, landscape: false };
      break;
    }
    case "tickets": {
      const rows = state.tickets.map((t) => [t.id, deviceName(t.deviceId), deviceTag(t.deviceId), t.severity, t.status, fmtDate(t.createdAt), t.reportedBy, t.issue, clientName(t.clientId)]);
      doc = { title: "Fault Reports", subtitle: org, columns: ["ID","Device","Tag","Severity","Status","Reported","Reported by","Issue","Client"], rows, landscape: true };
      break;
    }
    case "calibration": {
      const rows = state.calibrations.map((c) => [c.id, deviceName(c.deviceId), c.standard, c.date, c.nextDue, c.result, c.performedBy, c.certificate]);
      doc = { title: "Calibration Report", subtitle: org, columns: ["ID","Device","Standard","Date","Next due","Result","Performed by","Certificate"], rows, landscape: true };
      break;
    }
    case "inventory": {
      const rows = state.parts.map((p) => [p.sku, p.name, p.category, p.stock, p.min, p.reorderQty, p.unit, p.unitCost, p.location, vendorName(p.supplierId)]);
      doc = { title: "Inventory Report", subtitle: org, columns: ["SKU","Name","Category","Stock","Min","Reorder","Unit","Unit cost","Location","Supplier"], rows, landscape: true };
      break;
    }
    case "vendors": {
      const rows = state.vendors.map((v) => [v.name, v.type, v.contact, v.email, v.phone, v.rating, v.responseHours, v.city]);
      doc = { title: "Vendors Report", subtitle: org, columns: ["Name","Type","Contact","Email","Phone","Rating","Response h","City"], rows, landscape: true };
      break;
    }
    case "compliance": {
      const rows = state.compliance.map((c) => [c.name, c.category, c.standard, c.status, c.owner, c.expiry ? fmtDate(c.expiry) : "-", c.version]);
      doc = { title: "Compliance Report", subtitle: org, columns: ["Name","Category","Standard","Status","Owner","Expiry","Version"], rows, landscape: true };
      break;
    }
    case "team": {
      const rows = state.team.map((m) => [m.name, m.role, m.status, m.email, m.phone, m.activeJobs, m.utilization + "%", m.specialties.join("; ")]);
      doc = { title: "Team Report", subtitle: org, columns: ["Name","Role","Status","Email","Phone","Active jobs","Utilization","Specialties"], rows, landscape: true };
      break;
    }
    case "audit": {
      const rows = state.audit.map((a) => [new Date(a.at).toLocaleString(), a.actor, a.action, a.target, a.detail, a.type]);
      doc = { title: "Audit Log Report", subtitle: org, columns: ["Time","Actor","Action","Target","Detail","Type"], rows, landscape: true };
      break;
    }
    case "audit-event": {
      const id = String(body?.id || "");
      const event = state.audit.find((a) => a.id === id);
      if (!event) return NextResponse.json({ error: { code: "not_found", message: "Audit event not found." } }, { status: 404 });
      const rows = [
        ["Time", new Date(event.at).toLocaleString()],
        ["Actor", event.actor],
        ["Action", event.action],
        ["Target", event.target],
        ["Detail", event.detail],
        ["Type", event.type],
      ];
      doc = { title: "Audit Event - " + event.id, subtitle: org, columns: ["Field", "Value"], rows, landscape: false };
      break;
    }
    case "analytics": {
      const completed = state.workOrders.filter((w) => w.status === "Completed");
      const today = new Date().toISOString().slice(0,10);
      const overdue = state.workOrders.filter((w) => w.status !== "Completed" && w.status !== "Cancelled" && daysBetween(w.dueAt, today) < 0).length;
      const criticalOpen = state.workOrders.filter((w) => (w.priority === "Critical" || w.priority === "High") && w.status !== "Completed" && w.status !== "Cancelled").length;
      const pmDone = state.pms.filter((p) => daysBetween(p.lastDone, today) <= 30).length;
      const pmRate = state.pms.length ? Math.round((pmDone / state.pms.length) * 100) : 0;
      const rows: any[] = [
        ["Total devices", state.devices.length],
        ["Operational devices", state.devices.filter((d) => d.status === "Operational").length],
        ["Devices in fault", state.devices.filter((d) => d.status === "Fault").length],
        ["Open work orders", state.workOrders.filter((w) => w.status === "Open" || w.status === "In Progress").length],
        ["Overdue work orders", overdue],
        ["Critical/high open", criticalOpen],
        ["Completed work orders", completed.length],
        ["PM compliance (30d)", pmRate + "%"],
        ["Open fault reports", state.tickets.filter((t) => t.status !== "Closed" && t.status !== "Converted").length],
        ["Low stock parts", state.parts.filter((p) => p.stock <= p.min).length],
      ];
      doc = { title: "Analytics Summary Report", subtitle: org, columns: ["Metric", "Value"], rows, landscape: false };
      break;
    }
    case "asset-label": {
      const id = String(body?.id || "");
      const d = state.devices.find((x) => x.id === id);
      if (!d) return NextResponse.json({ error: { code: "not_found", message: "Device not found." } }, { status: 404 });
      const rows = [["Tag", d.tag],["Name", d.name],["Manufacturer", d.manufacturer],["Model", d.model],["Serial", d.serial],["Site", siteName(d.siteId)],["Department", d.department],["Client", clientName(d.clientId)],["Next PM", fmtDate(d.nextPm)]];
      doc = { title: "Asset Label - " + d.tag, subtitle: org, columns: ["Field","Value"], rows, landscape: false };
      break;
    }
    default:
      return NextResponse.json({ error: { code: "bad_request", message: "Unknown report type." } }, { status: 400 });
  }

  const bytes = await renderPdfTable(doc);
  const filename = safeName(body?.filename || (report + "-report")) + (String(body?.filename||"").endsWith(".pdf") ? "" : ".pdf");
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=\"" + filename + "\"",
      "Cache-Control": "no-store",
    },
  });
}
