import type { AppState, Ticket } from "./types";
import { ago, d } from "./utils";

function seedTicket(
  input: Partial<Ticket> & Pick<Ticket, "id" | "deviceId" | "reportedBy" | "createdAt" | "issue" | "severity" | "status">
): Ticket {
  return {
    title: input.issue.slice(0, 100),
    category: "Mechanical",
    equipmentName: "",
    assetTag: "",
    location: "",
    contactName: input.reportedBy,
    contactPhone: "",
    contactEmail: "",
    preferredVisit: "",
    startedAt: input.createdAt,
    downtimeImpact: "",
    safetyNotes: "",
    accessNotes: "",
    assigneeId: null,
    reporterUserId: null,
    ...input
  };
}

export const seedState: AppState = {
  users: [],
  clients: [
    { id: "cl-acme", name: "Acme Manufacturing", contactName: "Jamie Lee", email: "jamie@acme.example", phone: "+1 (555) 010-2200", address: "100 Industrial Way", notes: "Key account" },
    { id: "cl-northwind", name: "Northwind Facilities", contactName: "Morgan Patel", email: "morgan@northwind.example", phone: "+1 (555) 010-3300", address: "200 Commerce Park", notes: "" }
  ],
  sites: [
    { id: "site-main", name: "Optra Service Hub — Downtown", short: "Downtown", address: "400 Optra Ave, Suite 1200", kind: "Workshop" },
    { id: "site-north", name: "Optra Service Hub — Northside", short: "Northside", address: "88 Northpark Blvd, Building C", kind: "Satellite" },
    { id: "site-ops", name: "Optra Operations Center", short: "Operations", address: "1200 Industrial Pkwy, Level 2", kind: "Office" }
  ],

  vendors: [
    { id: "v-atlas", name: "Atlas Industrial", type: "OEM", contact: "Elena Voss", email: "service@atlas-industrial.example", phone: "+1 (800) 555-0142", rating: 4.8, responseHours: 4, city: "Dublin, CA" },
    { id: "v-siemens", name: "Siemens Service", type: "OEM", contact: "Ravi Menon", email: "support@siemens-service.example", phone: "+1 (800) 555-0188", rating: 4.5, responseHours: 8, city: "Oakland, NJ" },
    { id: "v-abb", name: "ABB Motion", type: "OEM", contact: "Grace Whitfield", email: "fieldservice@abb-motion.example", phone: "+1 (800) 555-0117", rating: 4.7, responseHours: 2, city: "Fort Worth, TX" },
    { id: "v-skf", name: "SKF Reliability", type: "OEM", contact: "Peter Lang", email: "reliability@skf.example", phone: "+1 (800) 555-0199", rating: 4.3, responseHours: 6, city: "Jacksonville, FL" },
    { id: "v-parker", name: "Parker Hannifin", type: "OEM", contact: "Ana Sokolov", email: "motion@parkervalve.example", phone: "+1 (800) 555-0176", rating: 4.1, responseHours: 12, city: "San Jose, CA" },
    { id: "v-rockwell", name: "Rockwell Automation", type: "OEM", contact: "Lukas Baum", email: "service@rockwell.example", phone: "+1 (800) 555-0164", rating: 4.6, responseHours: 10, city: "Köniz, CH" },
    { id: "v-emerson", name: "Emerson Process", type: "OEM", contact: "Maya Torres", email: "support@emerson.example", phone: "+1 (800) 555-0121", rating: 4.9, responseHours: 24, city: "Austin, TX" },
    { id: "v-kaeser", name: "Kaeser Compressors", type: "OEM", contact: "Chris Doyle", email: "service@kaeser.example", phone: "+1 (877) 555-0135", rating: 4.2, responseHours: 18, city: "Louisville, KY" },
    { id: "v-fluke", name: "Fluke Calibration", type: "Calibration Lab", contact: "Kenji Mori", email: "lab@fluke-cal.example", phone: "+1 (800) 555-0151", rating: 4.4, responseHours: 9, city: "Fremont, CA" },
    { id: "v-parts", name: "Industrial Parts Direct", type: "Parts Supplier", contact: "Claire Dubois", email: "orders@indparts.example", phone: "+1 (800) 555-0173", rating: 4.0, responseHours: 16, city: "Boise, ID" }
  ],

  contracts: [
    { id: "CT-2041", vendorId: "v-atlas", title: "Atlas Compressor & Rotating Equipment AMC", type: "AMC", start: d(-240), end: d(120), value: 48000, coverage: "Parts, labor, 2 PM visits, priority response", slaHours: 4, status: "Active" },
    { id: "CT-2042", vendorId: "v-emerson", title: "Emerson Boiler & Burner Service Agreement", type: "Service", start: d(-330), end: d(28), value: 96000, coverage: "Burner controls, 24/7 hotline, annual combustion test", slaHours: 2, status: "Expiring" },
    { id: "CT-2043", vendorId: "v-rockwell", title: "Rockwell Conveyor & Drive AMC", type: "AMC", start: d(-180), end: d(210), value: 32000, coverage: "Conveyors, VFD panels, sensors", slaHours: 8, status: "Active" },
    { id: "CT-2044", vendorId: "v-parker", title: "Parker Material Handling Warranty", type: "Warranty", start: d(-700), end: d(400), value: 0, coverage: "OEM parts and software updates", slaHours: 6, status: "Active" },
    { id: "CT-2045", vendorId: "v-abb", title: "ABB Robotics Support Agreement", type: "Service", start: d(-380), end: d(-14), value: 18000, coverage: "Annual PM and corrective labor", slaHours: 12, status: "Expired" },
    { id: "CT-2046", vendorId: "v-fluke", title: "Fluke Calibration Care Plan", type: "AMC", start: d(-65), end: d(300), value: 8500, coverage: "Two analyzers, annual calibration, certificates", slaHours: 10, status: "Active" },
    { id: "CT-2047", vendorId: "v-skf", title: "Reliability & Vibration Monitoring Program", type: "Service", start: d(-120), end: d(60), value: 14600, coverage: "Route-based vibration surveys, NIST-traceable reports", slaHours: 24, status: "Expiring" }
  ],

  devices: [
    { id: "AST-1001", tag: "CMP-1001", name: "Atlas GA-75 Air Compressor", manufacturer: "Atlas Industrial", model: "GA-75", serial: "AT-GA75-88214", category: "Compressor", siteId: "site-main", department: "Plant Room", status: "Operational", criticality: "High", purchaseDate: d(-820), warrantyEnd: d(180), amcEnd: d(120), lastPm: d(-168), nextPm: d(12), usageHours: 6120, purchaseValue: 48000, vendorId: "v-atlas", contractId: "CT-2041", clientId: "cl-acme", notes: "Primary plant air compressor. Oil analysis due with next PM.", firmware: "v4.2.1" },
    { id: "AST-1002", tag: "PMP-1002", name: "Grundfos CR-20 Process Pump", manufacturer: "Grundfos", model: "CR-20", serial: "GF-CR20-40217", category: "Pump", siteId: "site-main", department: "Pump House", status: "Operational", criticality: "High", purchaseDate: d(-1240), warrantyEnd: d(-120), amcEnd: d(210), lastPm: d(-96), nextPm: d(25), usageHours: 8740, purchaseValue: 22000, vendorId: "v-parker", clientId: "cl-acme", notes: "Process feed pump. Seal weep reported on drive end.", firmware: "n/a" },
    { id: "AST-1003", tag: "HVAC-1003", name: "Carrier 30XA Chiller", manufacturer: "Carrier", model: "30XA", serial: "CR-30XA-30112", category: "HVAC", siteId: "site-main", department: "Roof Plant", status: "Operational", criticality: "Medium", purchaseDate: d(-1580), warrantyEnd: d(-400), amcEnd: d(300), lastPm: d(-194), nextPm: d(-4), usageHours: 3420, purchaseValue: 61000, vendorId: "v-emerson", clientId: "cl-acme", notes: "Roof-mounted chiller. Condenser coil cleaning overdue.", firmware: "v2.9.0" },
    { id: "AST-1004", tag: "ELP-1004", name: "ABB ACS880 Drive Panel", manufacturer: "ABB", model: "ACS880", serial: "AB-ACS-77104", category: "Electrical", siteId: "site-main", department: "Line 1 MCC", status: "Operational", criticality: "Medium", purchaseDate: d(-960), warrantyEnd: d(-60), amcEnd: d(-20), lastPm: d(-140), nextPm: d(40), usageHours: 11200, purchaseValue: 18500, vendorId: "v-abb", contractId: "CT-2043", clientId: "cl-acme", notes: "Variable frequency drive for Line 1. Cooling fan within tolerance.", firmware: "v3.2.1" },
    { id: "AST-1005", tag: "CNV-1005", name: "Interroll Conveyor MCP-200", manufacturer: "Interroll", model: "MCP-200", serial: "IN-MCP-55931", category: "Conveyor", siteId: "site-main", department: "Packing Line 2", status: "Operational", criticality: "Medium", purchaseDate: d(-730), warrantyEnd: d(-30), amcEnd: d(210), lastPm: d(-52), nextPm: d(8), usageHours: 5270, purchaseValue: 14200, vendorId: "v-rockwell", contractId: "CT-2043", clientId: "cl-acme", notes: "Belt tracking drift reported by packing staff. Idler on order.", firmware: "v2.8.0" },
    { id: "AST-1006", tag: "CNC-1006", name: "Haas VF-4 CNC Mill", manufacturer: "Haas", model: "VF-4", serial: "HA-VF4-21408", category: "Machine Tool", siteId: "site-ops", department: "Machine Shop", status: "Operational", criticality: "High", purchaseDate: d(-610), warrantyEnd: d(300), amcEnd: d(120), lastPm: d(-175), nextPm: d(19), usageHours: 3980, purchaseValue: 92000, vendorId: "v-atlas", contractId: "CT-2041", clientId: "cl-acme", notes: "Spindle runout within spec after last service.", firmware: "v3.6.0" },
    { id: "AST-1007", tag: "VIB-1007", name: "SKF Vibration Analyzer CMXA 80", manufacturer: "SKF", model: "CMXA 80", serial: "SK-CMX-44012", category: "Instrumentation", siteId: "site-main", department: "Reliability Lab", status: "In Maintenance", criticality: "High", purchaseDate: d(-1450), warrantyEnd: d(-310), amcEnd: d(120), lastPm: d(-370), nextPm: d(-7), usageHours: 9630, purchaseValue: 68000, vendorId: "v-skf", contractId: "CT-2041", clientId: "cl-acme", notes: "Annual calibration in progress. Accelerometer cable requires replacement.", firmware: "v2.9.4" },
    { id: "AST-1008", tag: "ROB-1008", name: "ABB IRB 6700 Robot", manufacturer: "ABB", model: "IRB 6700", serial: "AB-IRB-66190", category: "Robotics", siteId: "site-ops", department: "Welding Cell", status: "In Maintenance", criticality: "High", purchaseDate: d(-1080), warrantyEnd: d(-280), amcEnd: d(-14), lastPm: d(-210), nextPm: d(2), usageHours: 2140, purchaseValue: 135000, vendorId: "v-abb", contractId: "CT-2045", clientId: "cl-acme", notes: "Axis 3 gearbox noise trending high. Service contract renewal pending.", firmware: "v7.0.5" },
    { id: "AST-1009", tag: "BLR-1009", name: "Cleaver-Brooks Steam Boiler", manufacturer: "Cleaver-Brooks", model: "CB-700", serial: "CB-700-30087", category: "Boiler", siteId: "site-ops", department: "Boiler Room", status: "Fault", criticality: "High", purchaseDate: d(-1560), warrantyEnd: d(-500), amcEnd: d(28), lastPm: d(-58), nextPm: d(30), usageHours: 4860, purchaseValue: 385000, vendorId: "v-emerson", contractId: "CT-2042", clientId: "cl-acme", notes: "Burner flame instability fault. OEM field engineer dispatched.", firmware: "v5.12.1" },
    { id: "AST-1010", tag: "LFT-1010", name: "Toyota 8FGU25 Forklift", manufacturer: "Toyota", model: "8FGU25", serial: "TY-8FG-88201", category: "Material Handling", siteId: "site-ops", department: "Warehouse", status: "Operational", criticality: "High", purchaseDate: d(-700), warrantyEnd: d(400), amcEnd: d(400), lastPm: d(-130), nextPm: d(50), usageHours: 2760, purchaseValue: 42000, vendorId: "v-parker", contractId: "CT-2044", clientId: "cl-northwind", notes: "LPG forklift. Mast chain inspection due next quarter.", firmware: "n/a" },
    { id: "AST-1011", tag: "MTR-1011", name: "Siemens 1LE1 Motor", manufacturer: "Siemens", model: "1LE1", serial: "SI-1LE-19934", category: "Motor", siteId: "site-ops", department: "Line 1", status: "Operational", criticality: "High", purchaseDate: d(-1900), warrantyEnd: d(-600), amcEnd: d(120), lastPm: d(-164), nextPm: d(16), usageHours: 7310, purchaseValue: 24000, vendorId: "v-siemens", clientId: "cl-northwind", notes: "Drive-end bearing replaced. Shaft alignment verified.", firmware: "n/a" },
    { id: "AST-1012", tag: "DRY-1012", name: "Kaeser TG Air Dryer", manufacturer: "Kaeser", model: "TG-500", serial: "KA-TG5-31042", category: "Compressor", siteId: "site-main", department: "Plant Room", status: "Operational", criticality: "Medium", purchaseDate: d(-1320), warrantyEnd: d(-220), amcEnd: d(-40), lastPm: d(-320), nextPm: d(33), usageHours: 4480, purchaseValue: 18000, vendorId: "v-kaeser", clientId: "cl-acme", notes: "Refrigerated dryer. Drain valve cleaned during last PM.", firmware: "v2.2.7" },
    { id: "AST-1013", tag: "PMP-1013", name: "Grundfos DDA Dosing Pump", manufacturer: "Grundfos", model: "DDA 30-4", serial: "GF-DDA-50127", category: "Pump", siteId: "site-main", department: "Water Treatment", status: "Operational", criticality: "Medium", purchaseDate: d(-860), warrantyEnd: d(-140), amcEnd: d(210), lastPm: d(-188), nextPm: d(-2), usageHours: 6840, purchaseValue: 9500, vendorId: "v-parker", contractId: "CT-2043", clientId: "cl-acme", notes: "Dosing pump verification overdue. Seal kit in stock.", firmware: "v1.9.2" },
    { id: "AST-1014", tag: "HVAC-1014", name: "Daikin VRV IV Unit", manufacturer: "Daikin", model: "VRV IV", serial: "DK-VRV-77310", category: "HVAC", siteId: "site-north", department: "Office Wing", status: "Operational", criticality: "Medium", purchaseDate: d(-580), warrantyEnd: d(160), amcEnd: d(160), lastPm: d(-140), nextPm: d(64), usageHours: 2910, purchaseValue: 22000, vendorId: "v-emerson", clientId: "cl-northwind", notes: "Software upgraded to v9.2. Zone mapping validated.", firmware: "v9.2" },
    { id: "AST-1015", tag: "ELC-1015", name: "Schneider 500 kVA Transformer", manufacturer: "Schneider", model: "500 kVA", serial: "SC-500-11209", category: "Electrical", siteId: "site-north", department: "Substation", status: "Operational", criticality: "Low", purchaseDate: d(-1040), warrantyEnd: d(-70), amcEnd: d(-70), lastPm: d(-155), nextPm: d(21), usageHours: 1870, purchaseValue: 38000, vendorId: "v-siemens", clientId: "cl-northwind", notes: "Installation acceptance test completed. Low load.", firmware: "n/a" },
    { id: "AST-1016", tag: "CNV-1016", name: "Dorner Belt Conveyor 2200", manufacturer: "Dorner", model: "2200", serial: "DN-2200-66018", category: "Conveyor", siteId: "site-main", department: "Packing Line 1", status: "Operational", criticality: "High", purchaseDate: d(-680), warrantyEnd: d(40), amcEnd: d(40), lastPm: d(-120), nextPm: d(5), usageHours: 3320, purchaseValue: 112000, vendorId: "v-rockwell", clientId: "cl-acme", notes: "Intermittent drive fault during start-up. Ticket open.", firmware: "v2024.2" },
    { id: "AST-1017", tag: "INS-1017", name: "Fluke 810 Vibration Tester", manufacturer: "Fluke", model: "810", serial: "FL-810-44031", category: "Instrumentation", siteId: "site-north", department: "Reliability Lab", status: "Operational", criticality: "Medium", purchaseDate: d(-1180), warrantyEnd: d(-150), amcEnd: d(300), lastPm: d(-181), nextPm: d(44), usageHours: 5410, purchaseValue: 54000, vendorId: "v-fluke", contractId: "CT-2046", clientId: "cl-northwind", notes: "Sensor kit calibrated during last PM.", firmware: "v4.8.1" },
    { id: "AST-1018", tag: "CHL-1018", name: "Trane RTAC Chiller", manufacturer: "Trane", model: "RTAC", serial: "TR-RTAC-60024", category: "HVAC", siteId: "site-north", department: "North Plant", status: "Operational", criticality: "Low", purchaseDate: d(-300), warrantyEnd: d(430), amcEnd: d(430), lastPm: d(-150), nextPm: d(28), usageHours: 940, purchaseValue: 26000, vendorId: "v-emerson", clientId: "cl-northwind", notes: "New unit. Under OEM warranty.", firmware: "n/a" }
  ],

  team: [
    { id: "TM-01", name: "Layla Haddad", initials: "LH", role: "Maintenance Engineering Manager", email: "layla.haddad@optra.example", phone: "+1 (555) 010-2201", specialties: ["Program leadership", "ISO 55001", "Capital planning"], certifications: [{ name: "ISO 55001 Lead Auditor", expiry: d(220) }, { name: "CMRP", expiry: d(400) }], activeJobs: 3, utilization: 72, status: "Available" },
    { id: "TM-02", name: "Omar Farouk", initials: "OF", role: "Senior Maintenance Technician", email: "omar.farouk@optra.example", phone: "+1 (555) 010-2202", specialties: ["Rotating equipment", "Pumps", "Electrical safety"], certifications: [{ name: "CMRT", expiry: d(150) }, { name: "Atlas Compressor Service", expiry: d(45) }], activeJobs: 4, utilization: 88, status: "On Job" },
    { id: "TM-03", name: "Priya Nair", initials: "PN", role: "Reliability Specialist", email: "priya.nair@optra.example", phone: "+1 (555) 010-2203", specialties: ["Vibration analysis", "Conveyors", "Lubrication"], certifications: [{ name: "ISO Cat II Vibration Analyst", expiry: d(90) }, { name: "Rockwell Drive Service", expiry: d(-10) }], activeJobs: 5, utilization: 94, status: "On Job" },
    { id: "TM-04", name: "Marcus Reed", initials: "MR", role: "Mechanical Systems Technician", email: "marcus.reed@optra.example", phone: "+1 (555) 010-2204", specialties: ["Boilers", "Robotics", "Alignment"], certifications: [{ name: "ABB Robot Service", expiry: d(310) }, { name: "NFPA 70E Electrical", expiry: d(60) }], activeJobs: 3, utilization: 81, status: "On Job" },
    { id: "TM-05", name: "Sofia Alvarez", initials: "SA", role: "Quality & Compliance Officer", email: "sofia.alvarez@optra.example", phone: "+1 (555) 010-2205", specialties: ["Regulatory", "CAPA", "Audit readiness"], certifications: [{ name: "ISO 9001 Lead Auditor", expiry: d(500) }, { name: "ISO 45001 Specialist", expiry: d(220) }], activeJobs: 2, utilization: 58, status: "Available" },
    { id: "TM-06", name: "Daniel Kim", initials: "DK", role: "OEM Field Service Engineer", email: "daniel.kim@atlas-industrial.example", phone: "+1 (555) 010-2206", specialties: ["Atlas compressors", "Burner controls", "Field service"], certifications: [{ name: "Atlas Industrial Systems", expiry: d(365) }], activeJobs: 1, utilization: 40, status: "Available" }
  ],

  workOrders: [
    {
      id: "WO-4046", title: "Boiler flame instability and burner lockout", type: "Corrective", deviceId: "AST-1009", priority: "Critical", status: "In Progress", assigneeId: "TM-04",
      createdAt: ago(9), dueAt: d(0), description: "Shift team reported flame failure alarm and unstable firing during peak load. Boiler locked out. OEM field engineer dispatched under Emerson SLA.",
      checklist: [
        { id: "c1", label: "Lock out boiler and verify fuel isolation", done: true },
        { id: "c2", label: "Download burner controller fault log", done: true },
        { id: "c3", label: "Inspect flame scanner and igniter", done: false },
        { id: "c4", label: "Replace burner nozzle if fouled", done: false },
        { id: "c5", label: "Combustion analysis across 3 load points", done: false },
        { id: "c6", label: "Supervisor approval and release to service", done: false }
      ],
      parts: [{ partId: "PT-1004", qty: 1 }], laborHours: 4.5, cost: 2100, downtimeHours: 6.5, slaHours: 4
    },
    {
      id: "WO-4045", title: "Annual preventive maintenance — CMXA 80 analyzer", type: "Preventive", deviceId: "AST-1007", priority: "High", status: "In Progress", assigneeId: "TM-03",
      createdAt: ago(30), dueAt: d(-7), description: "Overdue annual PM. Clean sensor ports, verify accelerometer response, replace cable, run calibration and back up route data.",
      checklist: [
        { id: "c1", label: "Back up route and measurement data", done: true },
        { id: "c2", label: "Clean sensor ports and connectors", done: true },
        { id: "c3", label: "Replace accelerometer cable", done: false },
        { id: "c4", label: "Run reference shaker calibration", done: false },
        { id: "c5", label: "Electrical safety test (charger)", done: false }
      ],
      parts: [{ partId: "PT-1012", qty: 2 }], laborHours: 3, cost: 420, downtimeHours: 4, slaHours: 24
    },
    {
      id: "WO-4044", title: "Robot axis 3 gearbox inspection and AMC renewal", type: "Corrective", deviceId: "AST-1008", priority: "High", status: "On Hold", assigneeId: "TM-02",
      createdAt: ago(52), dueAt: d(1), description: "Axis 3 gearbox noise trending above baseline. Replacement gearbox module required. Service contract expired; vendor quote awaiting approval.",
      checklist: [
        { id: "c1", label: "Capture vibration signature at 3 speeds", done: true },
        { id: "c2", label: "Confirm gearbox wear with OEM", done: true },
        { id: "c3", label: "Receive approved purchase order", done: false },
        { id: "c4", label: "Install module and re-master axes", done: false },
        { id: "c5", label: "Issue post-repair verification report", done: false }
      ],
      parts: [{ partId: "PT-1002", qty: 1 }], laborHours: 2, cost: 0, downtimeHours: 18, slaHours: 12
    },
    {
      id: "WO-4043", title: "Six-month PM — GA-75 air compressor", type: "Preventive", deviceId: "AST-1001", priority: "Medium", status: "Open", assigneeId: "TM-02",
      createdAt: ago(24), dueAt: d(3), description: "Scheduled six-month service: oil and filter change, cooler inspection, separator check, oil analysis sample and controls health check.",
      checklist: [
        { id: "c1", label: "Change oil and oil filter", done: false },
        { id: "c2", label: "Clean cooler and check fan", done: false },
        { id: "c3", label: "Inspect separator and drain valves", done: false },
        { id: "c4", label: "Take oil analysis sample", done: false },
        { id: "c5", label: "Customer sign-off", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 24
    },
    {
      id: "WO-4042", title: "Dosing pump calibration verification", type: "Calibration", deviceId: "AST-1013", priority: "Medium", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(80), dueAt: d(-1), completedAt: ago(6), description: "Verified DDA pump against reference flow meter at 25 / 50 / 75% setpoint. All readings within ±1%. New seal kit verified.",
      checklist: [
        { id: "c1", label: "Verify reference flow meter certificate", done: true },
        { id: "c2", label: "Test three flow setpoints", done: true },
        { id: "c3", label: "Document seal lot and results", done: true },
        { id: "c4", label: "Apply calibration sticker", done: true }
      ],
      parts: [{ partId: "PT-1007", qty: 3 }], laborHours: 1.2, cost: 135, downtimeHours: 0.5, slaHours: 48, signedBy: "Layla Haddad"
    },
    {
      id: "WO-4041", title: "Process pump seal weep investigation", type: "Corrective", deviceId: "AST-1002", priority: "Medium", status: "In Progress", assigneeId: "TM-03",
      createdAt: ago(71), dueAt: d(2), description: "Intermittent seal weep at drive end. Re-torqued gland, inspected shaft runout, monitoring for recurrence.",
      checklist: [
        { id: "c1", label: "Reproduce leak under load", done: true },
        { id: "c2", label: "Inspect mechanical seal faces", done: true },
        { id: "c3", label: "Check shaft runout and alignment", done: true },
        { id: "c4", label: "Capture 24-hour leak trend", done: false }
      ],
      parts: [], laborHours: 1.5, cost: 0, downtimeHours: 1, slaHours: 48
    },
    {
      id: "WO-4040", title: "Quarterly robot alignment inspection", type: "Inspection", deviceId: "AST-1008", priority: "High", status: "Open", assigneeId: "TM-04",
      createdAt: ago(18), dueAt: d(5), description: "Quarterly alignment and safety inspection. Verify axis zero positions, tool center point, interlocks and fencing sensors.",
      checklist: [
        { id: "c1", label: "Verify cell interlocks and fencing", done: false },
        { id: "c2", label: "Check axis zero and mastering", done: false },
        { id: "c3", label: "Validate tool center point", done: false },
        { id: "c4", label: "Review error log with OEM", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 24
    },
    {
      id: "WO-4039", title: "Replace Line 1 motor drive-end bearing", type: "Corrective", deviceId: "AST-1011", priority: "High", status: "Completed", assigneeId: "TM-04",
      createdAt: ago(120), dueAt: d(-3), completedAt: ago(48), description: "Bearing noise confirmed at 72% load. Replaced drive-end bearing, verified shaft alignment and recorded vibration baseline.",
      checklist: [
        { id: "c1", label: "Confirm bearing defect with vibration data", done: true },
        { id: "c2", label: "Replace drive-end bearing", done: true },
        { id: "c3", label: "Verify alignment and vibration", done: true },
        { id: "c4", label: "Line operator acceptance test", done: true }
      ],
      parts: [{ partId: "PT-1005", qty: 1 }], laborHours: 3.5, cost: 1850, downtimeHours: 5, slaHours: 8, signedBy: "Marcus Reed"
    },
    {
      id: "WO-4038", title: "VRV controller software upgrade to v9.2", type: "Installation", deviceId: "AST-1014", priority: "Low", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(200), dueAt: d(-6), completedAt: ago(140), description: "Upgraded Daikin VRV controller software, migrated zone schedules and validated operation across all indoor units.",
      checklist: [
        { id: "c1", label: "Back up controller configuration", done: true },
        { id: "c2", label: "Install v9.2 and drivers", done: true },
        { id: "c3", label: "Validate zone mapping and setpoints", done: true },
        { id: "c4", label: "Train facilities staff", done: true }
      ],
      parts: [], laborHours: 2, cost: 0, downtimeHours: 2, slaHours: 72, signedBy: "Omar Farouk"
    },
    {
      id: "WO-4037", title: "Boiler room electrical safety inspection", type: "Inspection", deviceId: "AST-1009", priority: "Medium", status: "Open", assigneeId: "TM-02",
      createdAt: ago(40), dueAt: d(7), description: "Annual NFPA 70E electrical safety testing for boiler room equipment. Coordinate with plant shutdown window.",
      checklist: [
        { id: "c1", label: "Schedule plant downtime window", done: false },
        { id: "c2", label: "Chassis leakage current test", done: false },
        { id: "c3", label: "Ground resistance test", done: false },
        { id: "c4", label: "Apply safety inspection labels", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 72
    },
    {
      id: "WO-4036", title: "Conveyor belt tracking drift repair", type: "Corrective", deviceId: "AST-1005", priority: "Medium", status: "On Hold", assigneeId: "TM-03",
      createdAt: ago(96), dueAt: d(4), description: "Belt drifts toward drive side after centering. Replacement idler roller on order from Rockwell; temporary guide installed.",
      checklist: [
        { id: "c1", label: "Confirm drift with tracking test", done: true },
        { id: "c2", label: "Order idler roller assembly", done: true },
        { id: "c3", label: "Install idler and re-track belt", done: false },
        { id: "c4", label: "Verify centering accuracy", done: false }
      ],
      parts: [{ partId: "PT-1009", qty: 1 }], laborHours: 1, cost: 0, downtimeHours: 0, slaHours: 48
    },
    {
      id: "WO-4035", title: "CNC validation after OEM spindle service", type: "Calibration", deviceId: "AST-1006", priority: "High", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(260), dueAt: d(-8), completedAt: ago(220), description: "Post-service validation using ball-bar and test coupon. Spindle runout within 0.005 mm; positioning repeatability within spec.",
      checklist: [
        { id: "c1", label: "Verify service report and parts", done: true },
        { id: "c2", label: "Run ball-bar circularity test", done: true },
        { id: "c3", label: "Compare against historical baseline", done: true },
        { id: "c4", label: "Attach certificate to asset record", done: true }
      ],
      parts: [], laborHours: 2, cost: 0, downtimeHours: 2, slaHours: 24, signedBy: "Layla Haddad"
    },
    {
      id: "WO-4034", title: "Chiller condenser fan motor replacement", type: "Corrective", deviceId: "AST-1003", priority: "Medium", status: "Completed", assigneeId: "TM-03",
      createdAt: ago(340), dueAt: d(-12), completedAt: ago(310), description: "Replaced failing condenser fan motor and cleaned coil. Discharge pressure restored to normal range.",
      checklist: [
        { id: "c1", label: "Confirm fan motor failure", done: true },
        { id: "c2", label: "Replace motor and align fan", done: true },
        { id: "c3", label: "Measure operating pressures", done: true },
        { id: "c4", label: "Clean condenser coil", done: true }
      ],
      parts: [{ partId: "PT-1003", qty: 1 }], laborHours: 1, cost: 95, downtimeHours: 1, slaHours: 48, signedBy: "Priya Nair"
    },
    {
      id: "WO-4033", title: "Conveyor drive fault on start-up", type: "Corrective", deviceId: "AST-1016", priority: "High", status: "Open", assigneeId: "TM-02",
      createdAt: ago(14), dueAt: d(2), description: "Drive faults intermittently when starting under load. Review VFD event log and motor current; re-terminate control wiring and escalate to OEM if recurring.",
      checklist: [
        { id: "c1", label: "Export VFD and PLC fault logs", done: false },
        { id: "c2", label: "Check motor current and insulation", done: false },
        { id: "c3", label: "Re-terminate control wiring", done: false },
        { id: "c4", label: "Run 3 loaded start tests", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 24
    },
    {
      id: "WO-4032", title: "Air dryer drain valve service", type: "Preventive", deviceId: "AST-1012", priority: "Low", status: "Completed", assigneeId: "TM-03",
      createdAt: ago(420), dueAt: d(-20), completedAt: ago(400), description: "Cleaned electronic drain valve, replaced filter cartridge and verified dew point under load.",
      checklist: [
        { id: "c1", label: "Clean drain valve strainer", done: true },
        { id: "c2", label: "Replace filter cartridge", done: true },
        { id: "c3", label: "Verify dew point", done: true },
        { id: "c4", label: "Record consumables used", done: true }
      ],
      parts: [{ partId: "PT-1013", qty: 2 }], laborHours: 1.5, cost: 60, downtimeHours: 1, slaHours: 48, signedBy: "Priya Nair"
    },
    {
      id: "WO-4031", title: "Installation and acceptance testing — RTAC chiller", type: "Installation", deviceId: "AST-1018", priority: "Medium", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(720), dueAt: d(-35), completedAt: ago(690), description: "Installed new Trane RTAC chiller at North Plant. Verified refrigerant charge, controls, electrical safety and operator training.",
      checklist: [
        { id: "c1", label: "Uncrate and position unit", done: true },
        { id: "c2", label: "Verify refrigerant charge and piping", done: true },
        { id: "c3", label: "Electrical safety test", done: true },
        { id: "c4", label: "Customer acceptance and training", done: true }
      ],
      parts: [], laborHours: 4, cost: 0, downtimeHours: 0, slaHours: 72, signedBy: "Layla Haddad"
    }
  ],

  pms: [
    { id: "PM-2001", deviceId: "AST-1001", title: "Air compressor six-month service", frequency: "Semi-annual", lastDone: d(-168), nextDue: d(12), assigneeId: "TM-02", active: true, estimatedHours: 2.5, checklist: ["Change oil and filter", "Clean cooler", "Inspect separator", "Oil analysis sample", "Controls check"] },
    { id: "PM-2002", deviceId: "AST-1002", title: "Process pump PM", frequency: "Quarterly", lastDone: d(-65), nextDue: d(25), assigneeId: "TM-03", active: true, estimatedHours: 1.5, checklist: ["Inspect seal and gland", "Check coupling alignment", "Verify flow and pressure", "Lubricate bearings"] },
    { id: "PM-2003", deviceId: "AST-1003", title: "Chiller PM & coil clean", frequency: "Annual", lastDone: d(-194), nextDue: d(-4), assigneeId: "TM-03", active: true, estimatedHours: 1, checklist: ["Clean condenser coil", "Check refrigerant charge", "Verify fan operation", "Electrical safety"] },
    { id: "PM-2004", deviceId: "AST-1005", title: "Conveyor belt tracking check", frequency: "Semi-annual", lastDone: d(-52), nextDue: d(8), assigneeId: "TM-02", active: true, estimatedHours: 1, checklist: ["Check belt tracking", "Inspect idlers and pulleys", "Verify tension", "Lubricate bearings"] },
    { id: "PM-2005", deviceId: "AST-1006", title: "CNC spindle precision check", frequency: "Annual", lastDone: d(-175), nextDue: d(19), assigneeId: "TM-02", active: true, estimatedHours: 2, checklist: ["Run ball-bar test", "Check spindle runout", "Back up parameters", "Software health check"] },
    { id: "PM-2006", deviceId: "AST-1007", title: "Vibration analyzer annual PM", frequency: "Annual", lastDone: d(-370), nextDue: d(-7), assigneeId: "TM-03", active: true, estimatedHours: 3, checklist: ["Clean sensor ports", "Replace cable", "Run shaker calibration", "Back up route data", "Electrical safety"] },
    { id: "PM-2007", deviceId: "AST-1008", title: "Robot gearbox PM & lubrication", frequency: "Semi-annual", lastDone: d(-210), nextDue: d(2), assigneeId: "TM-02", active: true, estimatedHours: 2, checklist: ["Sample gearbox oil", "Grease axes", "Check backlash", "Verify interlocks"] },
    { id: "PM-2008", deviceId: "AST-1009", title: "Boiler burner PM", frequency: "Semi-annual", lastDone: d(-58), nextDue: d(30), assigneeId: "TM-04", active: true, estimatedHours: 4, checklist: ["Combustion analysis", "Inspect burner nozzle", "Check flame scanner", "Test safety interlocks", "OEM diagnostics"] },
    { id: "PM-2009", deviceId: "AST-1011", title: "Motor service", frequency: "Annual", lastDone: d(-164), nextDue: d(16), assigneeId: "TM-04", active: true, estimatedHours: 3, checklist: ["Check insulation resistance", "Verify alignment", "Lubricate bearings", "Record vibration baseline", "Electrical safety"] },
    { id: "PM-2010", deviceId: "AST-1013", title: "Dosing pump verification", frequency: "Quarterly", lastDone: d(-88), nextDue: d(-2), assigneeId: "TM-02", active: true, estimatedHours: 1, checklist: ["Reference flow test", "Seal kit inspection", "Clean valves", "Calibration sticker"] },
    { id: "PM-2011", deviceId: "AST-1016", title: "Conveyor drive system PM", frequency: "Semi-annual", lastDone: d(-120), nextDue: d(5), assigneeId: "TM-03", active: true, estimatedHours: 2, checklist: ["Back up VFD parameters", "Clean panel filters", "Check belt tension", "Verify sensors"] },
    { id: "PM-2012", deviceId: "AST-1018", title: "Chiller warranty PM", frequency: "Annual", lastDone: d(-150), nextDue: d(28), assigneeId: "TM-02", active: true, estimatedHours: 1, checklist: ["Clean coils", "Verify refrigerant charge", "Check controls", "Electrical safety"] }
  ],

  calibrations: [
    { id: "CAL-501", deviceId: "AST-1013", standard: "Reference flow meter 0–50 L/h", performedBy: "Omar Farouk", date: d(-1), nextDue: d(89), result: "Pass", certificate: "PC-2026-1184", notes: "All three flow setpoints within ±1%." },
    { id: "CAL-502", deviceId: "AST-1001", standard: "Atlas pressure reference gauge", performedBy: "Omar Farouk", date: d(-168), nextDue: d(13), result: "Pass", certificate: "AT-CAL-88410", notes: "Discharge pressure within 0.5% of reference." },
    { id: "CAL-503", deviceId: "AST-1009", standard: "Emerson combustion analyzer", performedBy: "Daniel Kim", date: d(-58), nextDue: d(32), result: "Adjusted", certificate: "EM-FL-20991", notes: "Air/fuel ratio adjusted +3%. Repeat drift observed; corrective WO open." },
    { id: "CAL-504", deviceId: "AST-1008", standard: "ABB torque reference", performedBy: "Omar Farouk", date: d(-210), nextDue: d(2), result: "Fail", certificate: "AB-TQ-77120", notes: "Axis 3 torque 18% above baseline. Gearbox replacement required." },
    { id: "CAL-505", deviceId: "AST-1006", standard: "Haas ball-bar reference", performedBy: "Omar Farouk", date: d(-220), nextDue: d(145), result: "Pass", certificate: "HA-CNC-33018", notes: "Post-service validation within 0.005 mm repeatability." },
    { id: "CAL-506", deviceId: "AST-1017", standard: "Fluke vibration calibrator", performedBy: "Priya Nair", date: d(-181), nextDue: d(184), result: "Pass", certificate: "FL-VIB-50191", notes: "Sensor kit and reference shaker verified." },
    { id: "CAL-507", deviceId: "AST-1003", standard: "Carrier temperature reference", performedBy: "Priya Nair", date: d(-96), nextDue: d(89), result: "Pass", certificate: "CR-TMP-90812", notes: "Supply/return sensors within spec; coil cleaning outstanding." },
    { id: "CAL-508", deviceId: "AST-1015", standard: "Schneider power quality analyzer", performedBy: "Omar Farouk", date: d(-155), nextDue: d(210), result: "Pass", certificate: "SC-PQ-21044", notes: "Voltage and current readings within tolerance." },
    { id: "CAL-509", deviceId: "AST-1014", standard: "Daikin refrigerant gauge set", performedBy: "Omar Farouk", date: d(-140), nextDue: d(224), result: "Pass", certificate: "DK-VRV-44018", notes: "Post-upgrade operation validated." },
    { id: "CAL-510", deviceId: "AST-1010", standard: "Toyota load test weights", performedBy: "Daniel Kim", date: d(-130), nextDue: d(50), result: "Pass", certificate: "TY-LFT-99210", notes: "Mast and hydraulic load test verified." },
    { id: "CAL-511", deviceId: "AST-1011", standard: "Siemens insulation tester", performedBy: "Marcus Reed", date: d(-48), nextDue: d(317), result: "Pass", certificate: "SI-MTR-22109", notes: "Insulation resistance restored after bearing replacement." }
  ],

  parts: [
    { id: "PT-1001", sku: "ATL-CMP-VALVE-01", name: "Air compressor valve kit", category: "Compressor", stock: 0, min: 1, reorderQty: 1, unitCost: 8400, location: "Central Store · A-12", supplierId: "v-atlas", unit: "ea" },
    { id: "PT-1002", sku: "ABB-ROB-GRB-04", name: "Robot axis gearbox module", category: "Robotics", stock: 0, min: 1, reorderQty: 1, unitCost: 6200, location: "Central Store · B-04", supplierId: "v-abb", unit: "ea" },
    { id: "PT-1003", sku: "CAR-CHL-FAN-12", name: "Chiller condenser fan motor", category: "HVAC", stock: 8, min: 4, reorderQty: 8, unitCost: 95, location: "HVAC cabinet · C-02", supplierId: "v-emerson", unit: "ea" },
    { id: "PT-1004", sku: "EMR-BLR-NOZ-02", name: "Boiler burner nozzle assembly", category: "Boiler", stock: 1, min: 1, reorderQty: 1, unitCost: 5400, location: "Boiler store · L-01", supplierId: "v-emerson", unit: "ea" },
    { id: "PT-1005", sku: "SIE-MTR-BRG-07", name: "Motor drive-end bearing kit", category: "Mechanical", stock: 1, min: 1, reorderQty: 1, unitCost: 1850, location: "Central Store · L-03", supplierId: "v-siemens", unit: "ea" },
    { id: "PT-1006", sku: "RCK-CNV-PSU-03", name: "Conveyor drive power supply", category: "Conveyor", stock: 2, min: 1, reorderQty: 2, unitCost: 740, location: "Central Store · A-07", supplierId: "v-rockwell", unit: "ea" },
    { id: "PT-1007", sku: "PKR-PMP-SEAL-50", name: "Dosing pump seal kit (10 pack)", category: "Consumable", stock: 6, min: 8, reorderQty: 20, unitCost: 45, location: "Pump cabinet · C-05", supplierId: "v-parker", unit: "box" },
    { id: "PT-1008", sku: "SKF-VIB-CBL-01", name: "Vibration sensor cable assembly", category: "Instrumentation", stock: 1, min: 1, reorderQty: 1, unitCost: 3100, location: "Central Store · A-14", supplierId: "v-skf", unit: "ea" },
    { id: "PT-1009", sku: "RCK-CNV-IDL-02", name: "Conveyor idler roller", category: "Conveyor", stock: 0, min: 1, reorderQty: 1, unitCost: 620, location: "Central Store · A-05", supplierId: "v-rockwell", unit: "ea" },
    { id: "PT-1010", sku: "GEN-FILTER-ROLL-10", name: "Filter cartridge rolls (10 pack)", category: "Consumable", stock: 24, min: 10, reorderQty: 20, unitCost: 18, location: "Workshop supply · C-01", supplierId: "v-parts", unit: "pack" },
    { id: "PT-1011", sku: "KAE-DRY-REF-01", name: "Air dryer refrigerant charge", category: "HVAC", stock: 1, min: 1, reorderQty: 1, unitCost: 4200, location: "Plant store · L-02", supplierId: "v-kaeser", unit: "ea" },
    { id: "PT-1012", sku: "ATL-CMP-FLT-3", name: "Compressor air filter kit", category: "Preventive", stock: 5, min: 2, reorderQty: 6, unitCost: 72, location: "Central Store · D-03", supplierId: "v-atlas", unit: "kit" },
    { id: "PT-1013", sku: "EMR-BLR-GSK-05", name: "Boiler gasket set (5 pack)", category: "Consumable", stock: 12, min: 6, reorderQty: 12, unitCost: 30, location: "Workshop supply · C-03", supplierId: "v-emerson", unit: "pack" },
    { id: "PT-1014", sku: "FLK-UT-PROBE-01", name: "Ultrasonic thickness probe", category: "Instrumentation", stock: 1, min: 1, reorderQty: 1, unitCost: 2800, location: "Reliability cabinet · C-08", supplierId: "v-fluke", unit: "ea" },
    { id: "PT-1015", sku: "GEN-ESD-KIT-01", name: "ESD service kit", category: "Tools", stock: 4, min: 2, reorderQty: 4, unitCost: 120, location: "Workshop · W-01", supplierId: "v-parts", unit: "kit" },
    { id: "PT-1016", sku: "FLK-VIB-SHKR-01", name: "Reference vibration shaker", category: "Calibration", stock: 2, min: 1, reorderQty: 2, unitCost: 890, location: "Workshop · W-02", supplierId: "v-fluke", unit: "ea" }
  ],

  tickets: [
    seedTicket({ id: "TK-3301", deviceId: "AST-1009", reportedBy: "Shift supervisor — D. Okafor", createdAt: ago(10), issue: "Boiler flame failure alarm mid-shift; production line stopped.", title: "Boiler flame failure alarm", category: "Safety", severity: "Critical", status: "Converted", workOrderId: "WO-4046", downtimeImpact: "Production line stopped mid-shift." }),
    seedTicket({ id: "TK-3302", deviceId: "AST-1016", reportedBy: "Packing lead — A. Brooks", createdAt: ago(16), issue: "Conveyor drive faults intermittently during start-up.", title: "Conveyor drive faults at start-up", category: "Electrical", severity: "High", status: "Converted", workOrderId: "WO-4033" }),
    seedTicket({ id: "TK-3303", deviceId: "AST-1005", reportedBy: "Line operator — J. Wu", createdAt: ago(20), issue: "Conveyor belt drifts and will not stay centered.", title: "Conveyor belt tracking", category: "Mechanical", severity: "Medium", status: "Converted", workOrderId: "WO-4036" }),
    seedTicket({ id: "TK-3304", deviceId: "AST-1002", reportedBy: "Maintenance tech — S. Iqbal", createdAt: ago(28), issue: "Process pump seal weep appears approximately twice per shift.", title: "Process pump seal weep", category: "Mechanical", severity: "Medium", status: "Converted", workOrderId: "WO-4041" }),
    seedTicket({ id: "TK-3305", deviceId: "AST-1013", reportedBy: "Water treatment — M. Chen", createdAt: ago(34), issue: "Dosing pump output seems 2–3% higher than setpoint.", title: "Dosing pump output drift", category: "Controls", severity: "Medium", status: "Triaged" }),
    seedTicket({ id: "TK-3306", deviceId: "AST-1011", reportedBy: "Line coordinator — T. Walsh", createdAt: ago(44), issue: "Motor bearing noise at high load.", title: "Motor bearing noise", category: "Mechanical", severity: "High", status: "Closed", workOrderId: "WO-4039" }),
    seedTicket({ id: "TK-3307", deviceId: "AST-1003", reportedBy: "Facilities — H. Osei", createdAt: ago(3), issue: "Chiller condenser fan trips intermittently at high ambient.", title: "Chiller condenser fan trips", category: "HVAC", severity: "Low", status: "New" })
  ],

  compliance: [
    { id: "DOC-101", name: "ISO 9001:2015 Quality Management System", category: "Regulatory", standard: "ISO 9001", owner: "Sofia Alvarez", expiry: d(220), status: "Valid", version: "Rev 4.2" },
    { id: "DOC-102", name: "ISO 55001 Asset Management Certification", category: "Regulatory", standard: "ISO 55001", owner: "Sofia Alvarez", expiry: d(48), status: "Expiring", version: "2026" },
    { id: "DOC-103", name: "OSHA 1910 General Industry Compliance", category: "Regulatory", standard: "OSHA 1910", owner: "Sofia Alvarez", expiry: d(310), status: "Valid", version: "Rev 2.1" },
    { id: "DOC-104", name: "NFPA 70E Electrical Safety Test Records", category: "Certificate", standard: "NFPA 70E", owner: "Omar Farouk", expiry: d(12), status: "Expiring", version: "2026-Q4" },
    { id: "DOC-105", name: "Lockout/Tagout Program & Authorized Personnel", category: "Policy", standard: "OSHA 1910.147", owner: "Priya Nair", expiry: d(90), status: "Valid", version: "Rev 1.6" },
    { id: "DOC-106", name: "CAPA-2026-014 — Recurring compressor vibration", category: "CAPA", standard: "ISO 9001 §10.2", owner: "Layla Haddad", expiry: null, status: "Open", linkedDeviceId: "AST-1001", version: "Open" },
    { id: "DOC-107", name: "CAPA-2026-009 — Conveyor idler supplier trend", category: "CAPA", standard: "ISO 9001 §10.2", owner: "Priya Nair", expiry: null, status: "Closed", linkedDeviceId: "AST-1005", version: "Closed" },
    { id: "DOC-108", name: "Field Safety Notice — Dosing pump seal lot 26-08", category: "Recall", standard: "Supplier Safety Notice", owner: "Sofia Alvarez", expiry: null, status: "Open", linkedDeviceId: "AST-1013", version: "FSN-2026-08" },
    { id: "DOC-109", name: "Preventive Maintenance Procedure — Rotating Equipment", category: "Policy", standard: "Internal SOP-114", owner: "Marcus Reed", expiry: d(365), status: "Valid", version: "Rev 2.3" },
    { id: "DOC-110", name: "Technician Training Matrix — Mechanical Systems", category: "Training", standard: "ISO 9001 §7.2", owner: "Layla Haddad", expiry: d(30), status: "Expiring", version: "2026" },
    { id: "DOC-111", name: "Vendor Qualification — Fluke Calibration", category: "Certificate", standard: "ISO/IEC 17025", owner: "Sofia Alvarez", expiry: d(-20), status: "Expired", version: "2025" },
    { id: "DOC-112", name: "Environmental Compliance — Refrigerant Handling", category: "Regulatory", standard: "EPA 608", owner: "Sofia Alvarez", expiry: d(180), status: "Valid", version: "Rev 3.0" }
  ],

  audit: [
    { id: "AU-9001", at: ago(1), actor: "Omar Farouk", action: "Completed work order", target: "WO-4042", detail: "Dosing pump calibration verification signed off", type: "complete" },
    { id: "AU-9002", at: ago(2), actor: "Priya Nair", action: "Updated work order", target: "WO-4045", detail: "Checklist item completed: Clean sensor ports and connectors", type: "update" },
    { id: "AU-9003", at: ago(4), actor: "Layla Haddad", action: "Approved purchase", target: "PR-7781", detail: "Robot axis gearbox module — $6,200", type: "approve" },
    { id: "AU-9004", at: ago(6), actor: "Marcus Reed", action: "Added downtime", target: "AST-1009", detail: "6.5 hours downtime recorded for boiler fault", type: "update" },
    { id: "AU-9005", at: ago(9), actor: "System", action: "SLA escalation", target: "WO-4046", detail: "Critical work order exceeded 4-hour response target", type: "update" },
    { id: "AU-9006", at: ago(12), actor: "Sofia Alvarez", action: "Linked recall notice", target: "AST-1013", detail: "Field safety notice FSN-2026-08 linked to device", type: "update" },
    { id: "AU-9007", at: ago(18), actor: "Priya Nair", action: "Created work order", target: "WO-4040", detail: "Quarterly robot alignment inspection", type: "create" },
    { id: "AU-9008", at: ago(24), actor: "Layla Haddad", action: "Exported report", target: "PM Compliance — November", detail: "PDF export of monthly PM compliance", type: "export" },
    { id: "AU-9009", at: ago(30), actor: "Omar Farouk", action: "Updated asset", target: "AST-1005", detail: "Status changed to Operational with workaround note", type: "update" },
    { id: "AU-9010", at: ago(36), actor: "Sofia Alvarez", action: "Uploaded certificate", target: "DOC-104", detail: "NFPA 70E test records for Q4", type: "create" },
    { id: "AU-9011", at: ago(48), actor: "Marcus Reed", action: "Completed work order", target: "WO-4039", detail: "Motor bearing replacement signed by Line 1 coordinator", type: "complete" },
    { id: "AU-9012", at: ago(54), actor: "Layla Haddad", action: "Changed permission", target: "TM-05", detail: "Viewer upgraded to Manager role", type: "update" },
    { id: "AU-9013", at: ago(60), actor: "System", action: "Low stock alert", target: "PT-1007", detail: "Dosing pump seal kits below minimum (6 / 8)", type: "update" },
    { id: "AU-9014", at: ago(72), actor: "Daniel Kim", action: "Added service note", target: "AST-1009", detail: "OEM diagnostic uploaded; burner inspection pending", type: "create" }
  ],

  notifications: [
    { id: "NT-801", title: "Critical work order SLA breached", detail: "WO-4046 Boiler fault has been open 9h against a 4h SLA.", at: ago(1), type: "critical", read: false, href: "/work-orders/WO-4046" },
    { id: "NT-802", title: "PM overdue on CMXA 80 analyzer", detail: "Annual PM for AST-1007 is 7 days overdue.", at: ago(3), type: "warning", read: false, href: "/preventive" },
    { id: "NT-803", title: "Low stock: dosing pump seal kits", detail: "6 boxes remaining, minimum is 8. Reorder point reached.", at: ago(5), type: "warning", read: false, href: "/inventory" },
    { id: "NT-804", title: "Service contract expiring", detail: "Emerson Boiler & Burner Service Agreement ends in 28 days.", at: ago(20), type: "info", read: true, href: "/vendors" },
    { id: "NT-805", title: "Calibration certificate expiring", detail: "NFPA 70E electrical safety records expire in 12 days.", at: ago(26), type: "info", read: true, href: "/compliance" },
    { id: "NT-806", title: "Work order completed", detail: "WO-4042 Dosing pump calibration passed all test points.", at: ago(6), type: "success", read: true, href: "/work-orders/WO-4042" }
  ],

  settings: {
    theme: "light",
    activeSite: "all",
    compact: false,
    organization: "Optra Maintenance Services",
    contactName: "Layla Haddad",
    contactEmail: "layla.haddad@optra.example",
    contactPhone: "+1 (555) 010-2201",
    timezone: "America/New_York",
    notifyCritical: true,
    notifyPm: true,
    notifyStock: true,
    notifyContracts: true,
    weeklyDigest: true,
    autoAssign: true,
    requireSignoff: true,
    slaCritical: 4,
    slaHigh: 8,
    slaMedium: 48,
    slaLow: 72,
    defaultWorkOrderView: "list",
    currency: "USD",
    simpleMode: true
  }
};
