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
    { id: "cl-acme", name: "ClearView Eye Institute", contactName: "Dr. Jamie Lee", email: "jamie@clearview-eye.example", phone: "+1 (555) 010-2200", address: "100 Vision Way, Suite 300", notes: "Key account — three clinic locations" },
    { id: "cl-northwind", name: "Northwind Vision Clinics", contactName: "Dr. Morgan Patel", email: "morgan@northwind-vision.example", phone: "+1 (555) 010-3300", address: "200 Commerce Park, Building B", notes: "" }
  ],
  sites: [
    { id: "site-main", name: "Optra Eye Service Hub — Downtown", short: "Downtown", address: "400 Vision Ave, Suite 1200", kind: "Workshop" },
    { id: "site-north", name: "Optra Eye Service Hub — Northside", short: "Northside", address: "88 Northpark Blvd, Building C", kind: "Satellite" },
    { id: "site-ops", name: "Optra Ophthalmic Operations Center", short: "Operations", address: "1200 Biomedical Pkwy, Level 2", kind: "Office" }
  ],

  vendors: [
    { id: "v-topcon", name: "Topcon Healthcare", type: "OEM", contact: "Elena Voss", email: "service@topcon.example", phone: "+1 (800) 555-0142", rating: 4.8, responseHours: 4, city: "Oakland, CA" },
    { id: "v-zeiss", name: "ZEISS Vision Care", type: "OEM", contact: "Ravi Menon", email: "support@zeiss-vision.example", phone: "+1 (800) 555-0188", rating: 4.5, responseHours: 8, city: "Dublin, CA" },
    { id: "v-alcon", name: "Alcon Surgical", type: "OEM", contact: "Grace Whitfield", email: "fieldservice@alcon-surgical.example", phone: "+1 (800) 555-0117", rating: 4.7, responseHours: 2, city: "Fort Worth, TX" },
    { id: "v-nidek", name: "Nidek Medical", type: "OEM", contact: "Peter Lang", email: "service@nidek.example", phone: "+1 (800) 555-0199", rating: 4.3, responseHours: 6, city: "Fremont, CA" },
    { id: "v-reichert", name: "Reichert Technologies", type: "OEM", contact: "Ana Sokolov", email: "support@reichert.example", phone: "+1 (800) 555-0176", rating: 4.1, responseHours: 12, city: "Buffalo, NY" },
    { id: "v-heidelberg", name: "Heidelberg Engineering", type: "OEM", contact: "Lukas Baum", email: "service@heidelberg.example", phone: "+1 (800) 555-0164", rating: 4.6, responseHours: 10, city: "Franklin, MA" },
    { id: "v-haagstreit", name: "Haag-Streit", type: "OEM", contact: "Maya Torres", email: "support@haag-streit.example", phone: "+1 (800) 555-0121", rating: 4.9, responseHours: 24, city: "Köniz, CH" },
    { id: "v-optos", name: "Optos", type: "OEM", contact: "Chris Doyle", email: "service@optos.example", phone: "+1 (877) 555-0135", rating: 4.2, responseHours: 18, city: "Marlborough, MA" },
    { id: "v-quantel", name: "Quantel Medical", type: "OEM", contact: "Kenji Mori", email: "service@quantel-medical.example", phone: "+1 (800) 555-0151", rating: 4.4, responseHours: 9, city: "Cournon, FR" },
    { id: "v-fluke", name: "Fluke Biomedical", type: "Calibration Lab", contact: "Claire Dubois", email: "lab@fluke-biomed.example", phone: "+1 (800) 555-0173", rating: 4.0, responseHours: 16, city: "Everett, WA" },
    { id: "v-parts", name: "Ophthalmic Parts Direct", type: "Parts Supplier", contact: "Nadia Rahman", email: "orders@ophthalmic-parts.example", phone: "+1 (800) 555-0155", rating: 4.2, responseHours: 12, city: "Boise, ID" }
  ],

  contracts: [
    { id: "CT-2041", vendorId: "v-topcon", title: "Topcon Slit Lamp & Refraction Fleet AMC", type: "AMC", start: d(-240), end: d(120), value: 48000, coverage: "Parts, labor, 2 PM visits, priority response", slaHours: 4, status: "Active" },
    { id: "CT-2042", vendorId: "v-zeiss", title: "ZEISS OCT & Fundus Imaging Service Agreement", type: "Service", start: d(-330), end: d(28), value: 96000, coverage: "OCT and fundus diagnostics, 24/7 hotline, annual optical calibration", slaHours: 2, status: "Expiring" },
    { id: "CT-2043", vendorId: "v-alcon", title: "Alcon Phaco & Vitrectomy AMC", type: "AMC", start: d(-180), end: d(210), value: 32000, coverage: "Phaco consoles, handpieces, tubing, priority repair", slaHours: 8, status: "Active" },
    { id: "CT-2044", vendorId: "v-nidek", title: "Nidek Autorefractor Warranty", type: "Warranty", start: d(-700), end: d(400), value: 0, coverage: "OEM parts and software updates", slaHours: 6, status: "Active" },
    { id: "CT-2045", vendorId: "v-heidelberg", title: "Heidelberg Spectralis Support Agreement", type: "Service", start: d(-380), end: d(-14), value: 18000, coverage: "Annual PM and corrective labor", slaHours: 12, status: "Expired" },
    { id: "CT-2046", vendorId: "v-fluke", title: "Biomedical Calibration Care Plan", type: "AMC", start: d(-65), end: d(300), value: 8500, coverage: "Two analyzers, annual calibration, certificates", slaHours: 10, status: "Active" },
    { id: "CT-2047", vendorId: "v-reichert", title: "Diagnostic Calibration & Tonometer Program", type: "Service", start: d(-120), end: d(60), value: 14600, coverage: "Tonometer and lensmeter calibration, NIST-traceable reports", slaHours: 24, status: "Expiring" }
  ],

  devices: [
    { id: "AST-1001", tag: "SLT-1001", name: "Topcon SL-D701 Slit Lamp", manufacturer: "Topcon", model: "SL-D701", serial: "TP-SL701-88214", category: "Slit Lamp Biomicroscope", siteId: "site-main", department: "Clinic Room 1", status: "Operational", criticality: "High", purchaseDate: d(-820), warrantyEnd: d(180), amcEnd: d(120), lastPm: d(-168), nextPm: d(12), usageHours: 6120, purchaseValue: 28000, vendorId: "v-topcon", contractId: "CT-2041", clientId: "cl-acme", notes: "Primary diagnostic slit lamp. Illumination bulb replaced at last PM.", firmware: "v2.4.1" },
    { id: "AST-1002", tag: "OCT-1002", name: "ZEISS Cirrus 6000 OCT", manufacturer: "ZEISS", model: "Cirrus 6000", serial: "ZE-C6-40217", category: "Optical Coherence Tomography (OCT)", siteId: "site-main", department: "Imaging Suite", status: "Operational", criticality: "High", purchaseDate: d(-1240), warrantyEnd: d(-120), amcEnd: d(210), lastPm: d(-372), nextPm: d(-7), usageHours: 8740, purchaseValue: 145000, vendorId: "v-zeiss", contractId: "CT-2042", clientId: "cl-acme", notes: "Macular and optic nerve scans. Annual optics PM overdue.", firmware: "v11.2.0" },
    { id: "AST-1003", tag: "FUN-1003", name: "Topcon TRC-50DX Fundus Camera", manufacturer: "Topcon", model: "TRC-50DX", serial: "TP-TRC-30112", category: "Fundus Camera / Retinal Camera", siteId: "site-main", department: "Imaging Suite", status: "Operational", criticality: "Medium", purchaseDate: d(-1580), warrantyEnd: d(-400), amcEnd: d(300), lastPm: d(-194), nextPm: d(-4), usageHours: 3420, purchaseValue: 52000, vendorId: "v-topcon", contractId: "CT-2041", clientId: "cl-acme", notes: "Mydriatic fundus camera. Condenser fan cleaning overdue.", firmware: "v3.1.2" },
    { id: "AST-1004", tag: "PHA-1004", name: "Alcon Centurion Phaco System", manufacturer: "Alcon", model: "Centurion", serial: "AL-CEN-77104", category: "Phacoemulsification System", siteId: "site-main", department: "Operating Theatre 1", status: "Operational", criticality: "Medium", purchaseDate: d(-960), warrantyEnd: d(-60), amcEnd: d(-20), lastPm: d(-140), nextPm: d(40), usageHours: 11200, purchaseValue: 185000, vendorId: "v-alcon", contractId: "CT-2043", clientId: "cl-acme", notes: "Phaco console with active fluidics. Handpiece within tolerance.", firmware: "v4.2.1" },
    { id: "AST-1005", tag: "REF-1005", name: "Nidek ARK-1 Autorefractor", manufacturer: "Nidek", model: "ARK-1", serial: "ND-ARK-55931", category: "Autorefractor / Keratometer", siteId: "site-main", department: "Refraction Room 2", status: "Operational", criticality: "Medium", purchaseDate: d(-730), warrantyEnd: d(-30), amcEnd: d(210), lastPm: d(-52), nextPm: d(8), usageHours: 5270, purchaseValue: 24000, vendorId: "v-nidek", contractId: "CT-2044", clientId: "cl-acme", notes: "Chin-rest paper low. Printer feed occasionally jams.", firmware: "v2.8.0" },
    { id: "AST-1006", tag: "SLT-1006", name: "Haag-Streit BQ 900 Slit Lamp", manufacturer: "Haag-Streit", model: "BQ 900", serial: "HS-BQ9-21408", category: "Slit Lamp Biomicroscope", siteId: "site-ops", department: "Surgical Service Bay", status: "Operational", criticality: "High", purchaseDate: d(-610), warrantyEnd: d(300), amcEnd: d(120), lastPm: d(-175), nextPm: d(19), usageHours: 3980, purchaseValue: 42000, vendorId: "v-haagstreit", clientId: "cl-acme", notes: "Spare slit lamp used for service loaners and validation.", firmware: "n/a" },
    { id: "AST-1007", tag: "TON-1007", name: "Reichert Tono-Pen AVIA Tonometer", manufacturer: "Reichert", model: "Tono-Pen AVIA", serial: "RC-TPA-44012", category: "Tonometer", siteId: "site-main", department: "Glaucoma Clinic", status: "In Maintenance", criticality: "High", purchaseDate: d(-1450), warrantyEnd: d(-310), amcEnd: d(120), lastPm: d(-370), nextPm: d(-7), usageHours: 9630, purchaseValue: 6800, vendorId: "v-reichert", contractId: "CT-2047", clientId: "cl-acme", notes: "Annual calibration in progress. Probe tip supply below minimum.", firmware: "v2.9.4" },
    { id: "AST-1008", tag: "OCT-1008", name: "Heidelberg Spectralis HRA+OCT", manufacturer: "Heidelberg Engineering", model: "Spectralis", serial: "HE-SP-66190", category: "OCT Angiography (OCT-A)", siteId: "site-north", department: "Imaging Suite", status: "In Maintenance", criticality: "High", purchaseDate: d(-1080), warrantyEnd: d(-280), amcEnd: d(-14), lastPm: d(-210), nextPm: d(2), usageHours: 2140, purchaseValue: 210000, vendorId: "v-heidelberg", contractId: "CT-2045", clientId: "cl-northwind", notes: "OCT-A module noise trending high. Service contract renewal pending.", firmware: "v7.0.5" },
    { id: "AST-1009", tag: "VFD-1009", name: "ZEISS Humphrey Field Analyzer 3", manufacturer: "ZEISS", model: "HFA3 850", serial: "ZE-HFA-30087", category: "Visual Field Analyzer / Perimeter", siteId: "site-main", department: "Visual Field Room", status: "Fault", criticality: "High", purchaseDate: d(-1560), warrantyEnd: d(-500), amcEnd: d(28), lastPm: d(-58), nextPm: d(30), usageHours: 4860, purchaseValue: 65000, vendorId: "v-zeiss", contractId: "CT-2042", clientId: "cl-acme", notes: "Fixation monitor fault and intermittent network drop. OEM engineer dispatched.", firmware: "v5.12.1" },
    { id: "AST-1010", tag: "YAG-1010", name: "Nidek GYC-500 Green YAG Laser", manufacturer: "Nidek", model: "GYC-500", serial: "ND-GYC-88201", category: "YAG Laser", siteId: "site-main", department: "Laser Suite", status: "Operational", criticality: "High", purchaseDate: d(-700), warrantyEnd: d(400), amcEnd: d(400), lastPm: d(-130), nextPm: d(50), usageHours: 2760, purchaseValue: 98000, vendorId: "v-nidek", contractId: "CT-2044", clientId: "cl-acme", notes: "Capsulotomy laser. Laser safety inspection due next quarter.", firmware: "v3.4.0" },
    { id: "AST-1011", tag: "VIT-1011", name: "Alcon Constellation Vitrectomy System", manufacturer: "Alcon", model: "Constellation", serial: "AL-CON-19934", category: "Vitrectomy System", siteId: "site-ops", department: "Surgical Service Bay", status: "Operational", criticality: "High", purchaseDate: d(-1900), warrantyEnd: d(-600), amcEnd: d(120), lastPm: d(-164), nextPm: d(16), usageHours: 7310, purchaseValue: 165000, vendorId: "v-alcon", contractId: "CT-2043", clientId: "cl-northwind", notes: "Vitrectomy console and handpieces. Drive motor replaced.", firmware: "v6.1.2" },
    { id: "AST-1012", tag: "REF-1012", name: "Topcon KR-800 Autorefractor", manufacturer: "Topcon", model: "KR-800", serial: "TP-KR8-31042", category: "Autorefractor / Keratometer", siteId: "site-main", department: "Refraction Room 1", status: "Operational", criticality: "Medium", purchaseDate: d(-1320), warrantyEnd: d(-220), amcEnd: d(-40), lastPm: d(-320), nextPm: d(33), usageHours: 4480, purchaseValue: 18000, vendorId: "v-topcon", contractId: "CT-2041", clientId: "cl-acme", notes: "Screening autorefractor. Printer paper and dust filter serviced.", firmware: "v2.2.7" },
    { id: "AST-1013", tag: "US-1013", name: "Quantel Medical Compact Touch A/B Scan", manufacturer: "Quantel Medical", model: "Compact Touch", serial: "QM-AB-50127", category: "Ophthalmic Ultrasound (A-scan / B-scan)", siteId: "site-main", department: "Ultrasound Room", status: "Operational", criticality: "Medium", purchaseDate: d(-860), warrantyEnd: d(-140), amcEnd: d(210), lastPm: d(-188), nextPm: d(-2), usageHours: 6840, purchaseValue: 32000, vendorId: "v-quantel", clientId: "cl-acme", notes: "A/B-scan probe verification overdue. Probe cover kit in stock.", firmware: "v1.9.2" },
    { id: "AST-1014", tag: "MIC-1014", name: "ZEISS OPMI Lumera 700 Surgical Microscope", manufacturer: "ZEISS", model: "OPMI Lumera 700", serial: "ZE-OPM-77310", category: "Surgical Microscope", siteId: "site-north", department: "Operating Theatre 2", status: "Operational", criticality: "Medium", purchaseDate: d(-580), warrantyEnd: d(160), amcEnd: d(160), lastPm: d(-140), nextPm: d(64), usageHours: 2910, purchaseValue: 195000, vendorId: "v-zeiss", contractId: "CT-2042", clientId: "cl-northwind", notes: "Software upgraded to v9.2. Optics and illumination validated.", firmware: "v9.2" },
    { id: "AST-1015", tag: "BIO-1015", name: "ZEISS IOLMaster 700 Biometer", manufacturer: "ZEISS", model: "IOLMaster 700", serial: "ZE-IOL-11209", category: "Optical Biometer", siteId: "site-north", department: "Pre-op Biometry", status: "Operational", criticality: "Low", purchaseDate: d(-1040), warrantyEnd: d(-70), amcEnd: d(-70), lastPm: d(-155), nextPm: d(21), usageHours: 1870, purchaseValue: 85000, vendorId: "v-zeiss", contractId: "CT-2042", clientId: "cl-northwind", notes: "Installation acceptance test completed. Low utilisation.", firmware: "v1.90" },
    { id: "AST-1016", tag: "PHO-1016", name: "Topcon CV-5000 Phoropter", manufacturer: "Topcon", model: "CV-5000", serial: "TP-CV5-66018", category: "Phoropter / Refractor", siteId: "site-main", department: "Refraction Room 1", status: "Operational", criticality: "High", purchaseDate: d(-680), warrantyEnd: d(40), amcEnd: d(40), lastPm: d(-120), nextPm: d(5), usageHours: 3320, purchaseValue: 14000, vendorId: "v-topcon", contractId: "CT-2041", clientId: "cl-acme", notes: "Cross-cylinder dial stiff. Ticket open for refraction room 1.", firmware: "v2024.2" },
    { id: "AST-1017", tag: "LEN-1017", name: "Reichert LensChek Plus Lensmeter", manufacturer: "Reichert", model: "LensChek Plus", serial: "RC-LCP-44031", category: "Lensmeter / Focimeter", siteId: "site-north", department: "Optical Shop", status: "Operational", criticality: "Medium", purchaseDate: d(-1180), warrantyEnd: d(-150), amcEnd: d(300), lastPm: d(-181), nextPm: d(44), usageHours: 5410, purchaseValue: 9500, vendorId: "v-reichert", contractId: "CT-2047", clientId: "cl-northwind", notes: "Printer paper replenished. Verification lens set calibrated.", firmware: "v4.8.1" },
    { id: "AST-1018", tag: "VFD-1018", name: "Haag-Streit Octopus 900 Perimeter", manufacturer: "Haag-Streit", model: "Octopus 900", serial: "HS-OCT-60024", category: "Visual Field Analyzer / Perimeter", siteId: "site-north", department: "Visual Field Room", status: "Operational", criticality: "Low", purchaseDate: d(-300), warrantyEnd: d(430), amcEnd: d(430), lastPm: d(-150), nextPm: d(28), usageHours: 940, purchaseValue: 58000, vendorId: "v-haagstreit", clientId: "cl-northwind", notes: "New perimeter. Under OEM warranty.", firmware: "v2.6.0" }
  ],

  team: [
    { id: "TM-01", name: "Layla Haddad", initials: "LH", role: "Ophthalmic Service Manager", email: "layla.haddad@optra.example", phone: "+1 (555) 010-2201", specialties: ["Service leadership", "ISO 13485", "Capital planning"], certifications: [{ name: "ISO 13485 Lead Auditor", expiry: d(220) }, { name: "CBET", expiry: d(400) }], activeJobs: 3, utilization: 72, status: "Available" },
    { id: "TM-02", name: "Omar Farouk", initials: "OF", role: "Senior Ophthalmic Service Engineer", email: "omar.farouk@optra.example", phone: "+1 (555) 010-2202", specialties: ["Slit lamps", "Phaco systems", "Laser safety"], certifications: [{ name: "Alcon Phaco Service", expiry: d(150) }, { name: "Certified Laser Safety Officer", expiry: d(45) }], activeJobs: 4, utilization: 88, status: "On Job" },
    { id: "TM-03", name: "Priya Nair", initials: "PN", role: "Ophthalmic Imaging Specialist", email: "priya.nair@optra.example", phone: "+1 (555) 010-2203", specialties: ["OCT", "Fundus imaging", "Visual field"], certifications: [{ name: "ZEISS OCT Service", expiry: d(90) }, { name: "Heidelberg Spectralis Service", expiry: d(-10) }], activeJobs: 5, utilization: 94, status: "On Job" },
    { id: "TM-04", name: "Marcus Reed", initials: "MR", role: "Surgical Equipment Technician", email: "marcus.reed@optra.example", phone: "+1 (555) 010-2204", specialties: ["Phaco", "Vitrectomy", "Surgical microscopes"], certifications: [{ name: "Alcon Constellation Service", expiry: d(310) }, { name: "CBET", expiry: d(60) }], activeJobs: 3, utilization: 81, status: "On Job" },
    { id: "TM-05", name: "Sofia Alvarez", initials: "SA", role: "Quality & Compliance Officer", email: "sofia.alvarez@optra.example", phone: "+1 (555) 010-2205", specialties: ["Regulatory", "CAPA", "Audit readiness"], certifications: [{ name: "ISO 9001 Lead Auditor", expiry: d(500) }, { name: "ISO 13485 Specialist", expiry: d(220) }], activeJobs: 2, utilization: 58, status: "Available" },
    { id: "TM-06", name: "Daniel Kim", initials: "DK", role: "OEM Field Service Engineer", email: "daniel.kim@topcon.example", phone: "+1 (555) 010-2206", specialties: ["Topcon slit lamps", "Refraction", "Field service"], certifications: [{ name: "Topcon Service Certification", expiry: d(365) }], activeJobs: 1, utilization: 40, status: "Available" }
  ],

  workOrders: [
    {
      id: "WO-4046", title: "Perimeter fixation monitor failure", type: "Corrective", deviceId: "AST-1009", priority: "Critical", status: "In Progress", assigneeId: "TM-04",
      createdAt: ago(9), dueAt: d(0), description: "Visual field testing stopped mid-session. The fixation monitor drops out and the perimeter loses network connectivity. OEM field engineer dispatched under the ZEISS imaging agreement.",
      checklist: [
        { id: "c1", label: "Lock out perimeter and back up patient data", done: true },
        { id: "c2", label: "Export fixation monitor and network logs", done: true },
        { id: "c3", label: "Inspect fixation camera and cable harness", done: false },
        { id: "c4", label: "Replace fixation monitor board", done: false },
        { id: "c5", label: "Run 30-2 and 24-2 reliability checks", done: false },
        { id: "c6", label: "Supervisor approval and release to clinic", done: false }
      ],
      parts: [{ partId: "PT-1004", qty: 1 }], laborHours: 4.5, cost: 5400, downtimeHours: 6.5, slaHours: 4
    },
    {
      id: "WO-4045", title: "Annual preventive maintenance — Cirrus OCT optics", type: "Preventive", deviceId: "AST-1002", priority: "High", status: "In Progress", assigneeId: "TM-03",
      createdAt: ago(30), dueAt: d(-7), description: "Overdue annual PM. Clean optics and vents, verify scan quality, replace lens cleaning consumables, run the calibration phantom and back up reference data.",
      checklist: [
        { id: "c1", label: "Back up scan protocols and reference data", done: true },
        { id: "c2", label: "Clean objective lens and air vents", done: true },
        { id: "c3", label: "Run calibration phantom", done: false },
        { id: "c4", label: "Verify macular and optic nerve scan quality", done: false },
        { id: "c5", label: "Electrical safety test", done: false }
      ],
      parts: [{ partId: "PT-1008", qty: 1 }], laborHours: 3, cost: 310, downtimeHours: 4, slaHours: 24
    },
    {
      id: "WO-4044", title: "Spectralis OCT-A module fault", type: "Corrective", deviceId: "AST-1008", priority: "High", status: "On Hold", assigneeId: "TM-02",
      createdAt: ago(52), dueAt: d(1), description: "OCT-A signal strength is 18% below baseline. Heidelberg module replacement quoted; the service contract has expired and the purchase order is awaiting approval.",
      checklist: [
        { id: "c1", label: "Capture OCT-A signal and artifact samples", done: true },
        { id: "c2", label: "Confirm module wear with OEM", done: true },
        { id: "c3", label: "Receive approved purchase order", done: false },
        { id: "c4", label: "Install module and recalibrate", done: false },
        { id: "c5", label: "Issue post-repair verification report", done: false }
      ],
      parts: [], laborHours: 2, cost: 0, downtimeHours: 18, slaHours: 12
    },
    {
      id: "WO-4043", title: "Six-month PM — slit lamp illumination", type: "Preventive", deviceId: "AST-1001", priority: "Medium", status: "Open", assigneeId: "TM-02",
      createdAt: ago(24), dueAt: d(3), description: "Scheduled six-month service: replace the illumination bulb, clean optics, check slit width and filter wheels, verify the chin rest and table brake.",
      checklist: [
        { id: "c1", label: "Replace illumination bulb", done: false },
        { id: "c2", label: "Clean optics and mirrors", done: false },
        { id: "c3", label: "Check slit width and filter wheels", done: false },
        { id: "c4", label: "Verify chin rest and table brake", done: false },
        { id: "c5", label: "Clinic sign-off", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 24
    },
    {
      id: "WO-4042", title: "Tonometer calibration verification", type: "Calibration", deviceId: "AST-1007", priority: "Medium", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(80), dueAt: d(-1), completedAt: ago(6), description: "Verified the Tono-Pen AVIA against the reference tonometer and test eye at three pressures. All readings within ±1 mmHg. New probe tip lot released.",
      checklist: [
        { id: "c1", label: "Verify reference tonometer certificate", done: true },
        { id: "c2", label: "Test three pressure levels", done: true },
        { id: "c3", label: "Document probe lot and results", done: true },
        { id: "c4", label: "Apply calibration sticker", done: true }
      ],
      parts: [{ partId: "PT-1005", qty: 1 }], laborHours: 1.2, cost: 95, downtimeHours: 0.5, slaHours: 48, signedBy: "Layla Haddad"
    },
    {
      id: "WO-4041", title: "Phaco aspiration fault investigation", type: "Corrective", deviceId: "AST-1004", priority: "Medium", status: "In Progress", assigneeId: "TM-03",
      createdAt: ago(71), dueAt: d(2), description: "Aspiration fluctuates during cortex removal. Inspected tubing and cassette, re-seated the pump and is monitoring vacuum stability under load.",
      checklist: [
        { id: "c1", label: "Reproduce vacuum fluctuation on bench", done: true },
        { id: "c2", label: "Inspect cassette and tubing", done: true },
        { id: "c3", label: "Check pump seal and vacuum sensor", done: true },
        { id: "c4", label: "Capture 24-hour stability trend", done: false }
      ],
      parts: [], laborHours: 1.5, cost: 0, downtimeHours: 1, slaHours: 48
    },
    {
      id: "WO-4040", title: "Quarterly laser safety inspection", type: "Inspection", deviceId: "AST-1010", priority: "High", status: "Open", assigneeId: "TM-04",
      createdAt: ago(18), dueAt: d(5), description: "Quarterly YAG laser safety inspection. Verify the interlock, key control, warning sign, beam stop and output power against the laser safety program.",
      checklist: [
        { id: "c1", label: "Verify door interlock and key control", done: false },
        { id: "c2", label: "Inspect warning signs and beam stop", done: false },
        { id: "c3", label: "Measure output power with the power meter", done: false },
        { id: "c4", label: "Update laser safety log", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 24
    },
    {
      id: "WO-4039", title: "Replace phaco handpiece drive bearing", type: "Corrective", deviceId: "AST-1004", priority: "High", status: "Completed", assigneeId: "TM-04",
      createdAt: ago(120), dueAt: d(-3), completedAt: ago(48), description: "Handpiece bearing noise confirmed during bench test. Replaced the drive bearing kit, balanced the handpiece and passed the irrigation/aspiration test.",
      checklist: [
        { id: "c1", label: "Confirm bearing defect on bench", done: true },
        { id: "c2", label: "Replace drive bearing kit", done: true },
        { id: "c3", label: "Balance handpiece and run I/A test", done: true },
        { id: "c4", label: "Surgeon acceptance test", done: true }
      ],
      parts: [{ partId: "PT-1002", qty: 1 }], laborHours: 3.5, cost: 3900, downtimeHours: 5, slaHours: 8, signedBy: "Marcus Reed"
    },
    {
      id: "WO-4038", title: "Biometer software upgrade to v1.90", type: "Installation", deviceId: "AST-1015", priority: "Low", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(200), dueAt: d(-6), completedAt: ago(140), description: "Upgraded the IOLMaster software, migrated reference eye data and validated axial length repeatability with the calibration eye.",
      checklist: [
        { id: "c1", label: "Back up biometry configuration", done: true },
        { id: "c2", label: "Install v1.90 and drivers", done: true },
        { id: "c3", label: "Validate axial length repeatability", done: true },
        { id: "c4", label: "Train pre-op staff", done: true }
      ],
      parts: [], laborHours: 2, cost: 0, downtimeHours: 2, slaHours: 72, signedBy: "Omar Farouk"
    },
    {
      id: "WO-4037", title: "Perimeter electrical safety inspection", type: "Inspection", deviceId: "AST-1018", priority: "Medium", status: "Open", assigneeId: "TM-02",
      createdAt: ago(40), dueAt: d(7), description: "Annual electrical safety test for the Octopus 900. Coordinate with the visual field clinic for a quiet testing window.",
      checklist: [
        { id: "c1", label: "Schedule clinic downtime window", done: false },
        { id: "c2", label: "Chassis leakage current test", done: false },
        { id: "c3", label: "Ground resistance test", done: false },
        { id: "c4", label: "Apply safety inspection label", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 72
    },
    {
      id: "WO-4036", title: "Phoropter cross-cylinder dial repair", type: "Corrective", deviceId: "AST-1016", priority: "Medium", status: "On Hold", assigneeId: "TM-03",
      createdAt: ago(96), dueAt: d(4), description: "The cross-cylinder dial will not click into its detents. Replacement assembly on order from Topcon; a fixed lens holder is in use meanwhile.",
      checklist: [
        { id: "c1", label: "Confirm dial detent failure", done: true },
        { id: "c2", label: "Order cross-cylinder assembly", done: true },
        { id: "c3", label: "Install assembly and verify detents", done: false },
        { id: "c4", label: "Check refraction accuracy", done: false }
      ],
      parts: [{ partId: "PT-1009", qty: 1 }], laborHours: 1, cost: 0, downtimeHours: 0, slaHours: 48
    },
    {
      id: "WO-4035", title: "Surgical microscope post-service validation", type: "Calibration", deviceId: "AST-1014", priority: "High", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(260), dueAt: d(-8), completedAt: ago(220), description: "Post-service optical validation of the OPMI Lumera 700. Magnification, focus, illumination and coaxial alignment are within specification.",
      checklist: [
        { id: "c1", label: "Verify service report and parts", done: true },
        { id: "c2", label: "Check magnification and focus", done: true },
        { id: "c3", label: "Compare illumination against baseline", done: true },
        { id: "c4", label: "Attach certificate to asset record", done: true }
      ],
      parts: [], laborHours: 2, cost: 0, downtimeHours: 2, slaHours: 24, signedBy: "Layla Haddad"
    },
    {
      id: "WO-4034", title: "Fundus camera condenser fan replacement", type: "Corrective", deviceId: "AST-1003", priority: "Medium", status: "Completed", assigneeId: "TM-03",
      createdAt: ago(340), dueAt: d(-12), completedAt: ago(310), description: "The condenser fan was noisy and drawing high current. Replaced the fan, cleaned the optics and verified exposure consistency.",
      checklist: [
        { id: "c1", label: "Confirm fan failure", done: true },
        { id: "c2", label: "Replace fan and clean optics", done: true },
        { id: "c3", label: "Verify exposure consistency", done: true },
        { id: "c4", label: "Clinic acceptance test", done: true }
      ],
      parts: [{ partId: "PT-1003", qty: 1 }], laborHours: 1, cost: 320, downtimeHours: 1, slaHours: 48, signedBy: "Priya Nair"
    },
    {
      id: "WO-4033", title: "Vitrectomy console boot fault", type: "Corrective", deviceId: "AST-1011", priority: "High", status: "Open", assigneeId: "TM-02",
      createdAt: ago(14), dueAt: d(2), description: "The console intermittently fails to boot and reports a handpiece communication error. Export logs, reseat boards and escalate to Alcon if it recurs.",
      checklist: [
        { id: "c1", label: "Export console and handpiece logs", done: false },
        { id: "c2", label: "Reseat control boards and cables", done: false },
        { id: "c3", label: "Run handpiece communication test", done: false },
        { id: "c4", label: "Complete 3 boot cycles under load", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 24
    },
    {
      id: "WO-4032", title: "Autorefractor printer and dust filter service", type: "Preventive", deviceId: "AST-1012", priority: "Low", status: "Completed", assigneeId: "TM-03",
      createdAt: ago(420), dueAt: d(-20), completedAt: ago(400), description: "Cleaned the dust filter, replaced printer paper and checked measurement accuracy with the model eye.",
      checklist: [
        { id: "c1", label: "Clean dust filter and intake", done: true },
        { id: "c2", label: "Replace printer paper", done: true },
        { id: "c3", label: "Verify model eye accuracy", done: true },
        { id: "c4", label: "Record consumables used", done: true }
      ],
      parts: [{ partId: "PT-1012", qty: 1 }, { partId: "PT-1006", qty: 1 }], laborHours: 1.5, cost: 90, downtimeHours: 1, slaHours: 48, signedBy: "Priya Nair"
    },
    {
      id: "WO-4031", title: "Installation and acceptance — IOLMaster 700", type: "Installation", deviceId: "AST-1015", priority: "Medium", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(720), dueAt: d(-35), completedAt: ago(690), description: "Installed and accepted the IOLMaster 700 at the Northside pre-op clinic. Verified biometry repeatability, network integration and staff training.",
      checklist: [
        { id: "c1", label: "Uncrate and position unit", done: true },
        { id: "c2", label: "Verify reference eye and repeatability", done: true },
        { id: "c3", label: "Network and EMR integration test", done: true },
        { id: "c4", label: "Customer acceptance and training", done: true }
      ],
      parts: [], laborHours: 4, cost: 0, downtimeHours: 0, slaHours: 72, signedBy: "Layla Haddad"
    }
  ],

  pms: [
    { id: "PM-2001", deviceId: "AST-1001", title: "Slit lamp six-month service", frequency: "Semi-annual", lastDone: d(-168), nextDue: d(12), assigneeId: "TM-02", active: true, estimatedHours: 2.5, checklist: ["Replace illumination bulb", "Clean optics and mirrors", "Check slit width and filters", "Verify chin rest and brake", "Electrical safety test"] },
    { id: "PM-2002", deviceId: "AST-1002", title: "OCT annual optics PM", frequency: "Annual", lastDone: d(-372), nextDue: d(-7), assigneeId: "TM-03", active: true, estimatedHours: 3, checklist: ["Clean objective and vents", "Run calibration phantom", "Verify scan quality", "Back up reference data", "Electrical safety test"] },
    { id: "PM-2003", deviceId: "AST-1003", title: "Fundus camera PM & fan clean", frequency: "Annual", lastDone: d(-194), nextDue: d(-4), assigneeId: "TM-03", active: true, estimatedHours: 1, checklist: ["Clean condenser fan", "Clean optics", "Verify exposure consistency", "Electrical safety test"] },
    { id: "PM-2004", deviceId: "AST-1005", title: "Autorefractor calibration check", frequency: "Semi-annual", lastDone: d(-52), nextDue: d(8), assigneeId: "TM-02", active: true, estimatedHours: 1, checklist: ["Clean chin rest and lens", "Run model eye check", "Replace printer paper", "Verify alignment"] },
    { id: "PM-2005", deviceId: "AST-1010", title: "YAG laser safety & alignment PM", frequency: "Annual", lastDone: d(-175), nextDue: d(19), assigneeId: "TM-04", active: true, estimatedHours: 2, checklist: ["Verify aiming beam", "Measure output power", "Check safety interlocks", "Back up settings", "Laser safety log"] },
    { id: "PM-2006", deviceId: "AST-1007", title: "Tonometer calibration PM", frequency: "Annual", lastDone: d(-370), nextDue: d(-7), assigneeId: "TM-03", active: true, estimatedHours: 3, checklist: ["Verify against reference tonometer", "Check probe mechanism", "Run test eye", "Document certificate"] },
    { id: "PM-2007", deviceId: "AST-1008", title: "Spectralis OCT-A PM", frequency: "Semi-annual", lastDone: d(-210), nextDue: d(2), assigneeId: "TM-02", active: true, estimatedHours: 2, checklist: ["Clean optics", "Run OCT-A phantom", "Check fixation target", "Verify scan quality"] },
    { id: "PM-2008", deviceId: "AST-1009", title: "Perimeter PM & fixation check", frequency: "Semi-annual", lastDone: d(-58), nextDue: d(30), assigneeId: "TM-04", active: true, estimatedHours: 4, checklist: ["Clean bowl and fixation camera", "Run reliability test", "Check network connection", "Verify stimulus calibration", "OEM diagnostics"] },
    { id: "PM-2009", deviceId: "AST-1011", title: "Vitrectomy console PM", frequency: "Annual", lastDone: d(-164), nextDue: d(16), assigneeId: "TM-04", active: true, estimatedHours: 3, checklist: ["Check pressure and flow", "Inspect handpieces", "Verify emergency stop", "Back up settings", "Electrical safety test"] },
    { id: "PM-2010", deviceId: "AST-1013", title: "A/B-scan probe verification", frequency: "Quarterly", lastDone: d(-88), nextDue: d(-2), assigneeId: "TM-02", active: true, estimatedHours: 1, checklist: ["Run probe verification", "Inspect probe covers", "Clean probe and controls", "Apply calibration sticker"] },
    { id: "PM-2011", deviceId: "AST-1016", title: "Phoropter mechanical PM", frequency: "Semi-annual", lastDone: d(-120), nextDue: d(5), assigneeId: "TM-03", active: true, estimatedHours: 2, checklist: ["Check dial detents", "Clean lenses and prisms", "Verify axis scales", "Lubricate controls"] },
    { id: "PM-2012", deviceId: "AST-1014", title: "Surgical microscope PM", frequency: "Annual", lastDone: d(-150), nextDue: d(28), assigneeId: "TM-02", active: true, estimatedHours: 1, checklist: ["Clean optics", "Check illumination", "Verify coaxial alignment", "Electrical safety test"] }
  ],

  calibrations: [
    { id: "CAL-501", deviceId: "AST-1007", standard: "Reference tonometer and test eye", performedBy: "Omar Farouk", date: d(-1), nextDue: d(89), result: "Pass", certificate: "PC-2026-1184", notes: "IOP within ±1 mmHg at three test pressures." },
    { id: "CAL-502", deviceId: "AST-1001", standard: "Optical power and illumination reference", performedBy: "Omar Farouk", date: d(-168), nextDue: d(13), result: "Pass", certificate: "TP-CAL-88410", notes: "Illumination and magnification within specification." },
    { id: "CAL-503", deviceId: "AST-1009", standard: "Humphrey fixation and stimulus reference", performedBy: "Daniel Kim", date: d(-58), nextDue: d(32), result: "Adjusted", certificate: "ZE-VF-20991", notes: "Fixation monitor adjusted; repeat drift observed, corrective WO open." },
    { id: "CAL-504", deviceId: "AST-1008", standard: "Heidelberg OCT-A reference phantom", performedBy: "Omar Farouk", date: d(-210), nextDue: d(2), result: "Fail", certificate: "HE-OCT-77120", notes: "OCT-A signal 18% below baseline. Module service required." },
    { id: "CAL-505", deviceId: "AST-1014", standard: "Surgical microscope optical reference", performedBy: "Omar Farouk", date: d(-220), nextDue: d(145), result: "Pass", certificate: "ZE-OPM-33018", notes: "Optics and illumination within 5% of reference." },
    { id: "CAL-506", deviceId: "AST-1017", standard: "Lensmeter verification lens set", performedBy: "Priya Nair", date: d(-181), nextDue: d(184), result: "Pass", certificate: "RC-LEN-50191", notes: "Sphere and cylinder within 0.06 D of reference." },
    { id: "CAL-507", deviceId: "AST-1003", standard: "Fundus camera exposure reference", performedBy: "Priya Nair", date: d(-96), nextDue: d(89), result: "Pass", certificate: "TP-FUN-90812", notes: "Exposure and focus within specification; fan cleaning outstanding." },
    { id: "CAL-508", deviceId: "AST-1010", standard: "Laser output power meter", performedBy: "Omar Farouk", date: d(-155), nextDue: d(210), result: "Pass", certificate: "ND-YAG-21044", notes: "Output within ±5% of set power." },
    { id: "CAL-509", deviceId: "AST-1015", standard: "IOLMaster reference eye", performedBy: "Omar Farouk", date: d(-140), nextDue: d(224), result: "Pass", certificate: "ZE-BIO-44018", notes: "Axial length repeatability within 0.02 mm." },
    { id: "CAL-510", deviceId: "AST-1005", standard: "Autorefractor model eye", performedBy: "Daniel Kim", date: d(-130), nextDue: d(50), result: "Pass", certificate: "ND-REF-99210", notes: "Sphere, cylinder and axis within tolerance." },
    { id: "CAL-511", deviceId: "AST-1011", standard: "Vitrectomy pressure and flow reference", performedBy: "Marcus Reed", date: d(-48), nextDue: d(317), result: "Pass", certificate: "AL-VIT-22109", notes: "Pressure and flow verified after drive motor replacement." }
  ],

  parts: [
    { id: "PT-1001", sku: "TOP-SL-BULB-01", name: "Slit lamp illumination bulb (6V 20W)", category: "Slit Lamp", stock: 0, min: 2, reorderQty: 4, unitCost: 180, location: "Optics Store · A-12", supplierId: "v-topcon", unit: "ea" },
    { id: "PT-1002", sku: "ALC-PHA-HP-04", name: "Phaco handpiece repair kit", category: "Surgical", stock: 0, min: 1, reorderQty: 1, unitCost: 3900, location: "Surgical Store · B-04", supplierId: "v-alcon", unit: "ea" },
    { id: "PT-1003", sku: "TOP-FUN-FAN-12", name: "Fundus camera condenser fan", category: "Imaging", stock: 8, min: 4, reorderQty: 8, unitCost: 320, location: "Imaging Store · C-02", supplierId: "v-topcon", unit: "ea" },
    { id: "PT-1004", sku: "ZEI-VF-FIX-02", name: "Perimeter fixation monitor board", category: "Visual Field", stock: 1, min: 1, reorderQty: 1, unitCost: 5400, location: "Electronics Store · L-01", supplierId: "v-zeiss", unit: "ea" },
    { id: "PT-1005", sku: "REI-TON-TIP-07", name: "Tonometer probe tips (box of 100)", category: "Consumable", stock: 1, min: 4, reorderQty: 8, unitCost: 95, location: "Clinic Store · L-03", supplierId: "v-reichert", unit: "box" },
    { id: "PT-1006", sku: "NID-REF-PPR-03", name: "Autorefractor printer paper (10 rolls)", category: "Consumable", stock: 2, min: 6, reorderQty: 12, unitCost: 45, location: "Clinic Store · A-07", supplierId: "v-nidek", unit: "pack" },
    { id: "PT-1007", sku: "HS-SL-CHIN-50", name: "Slit lamp chin-rest paper (10 pack)", category: "Consumable", stock: 6, min: 8, reorderQty: 20, unitCost: 28, location: "Clinic Store · C-05", supplierId: "v-haagstreit", unit: "pack" },
    { id: "PT-1008", sku: "ZEI-OCT-LENS-01", name: "OCT objective lens cleaning kit", category: "Imaging", stock: 1, min: 1, reorderQty: 1, unitCost: 310, location: "Imaging Store · A-14", supplierId: "v-zeiss", unit: "ea" },
    { id: "PT-1009", sku: "TOP-PHO-CC-02", name: "Phoropter cross-cylinder assembly", category: "Refraction", stock: 0, min: 1, reorderQty: 1, unitCost: 620, location: "Optics Store · A-05", supplierId: "v-topcon", unit: "ea" },
    { id: "PT-1010", sku: "GEN-OPT-WIPE-10", name: "Lint-free optical wipes (10 pack)", category: "Consumable", stock: 24, min: 10, reorderQty: 20, unitCost: 18, location: "Workshop Store · C-01", supplierId: "v-parts", unit: "pack" },
    { id: "PT-1011", sku: "ALC-PHA-CAS-01", name: "Phaco cassette and tubing pack", category: "Surgical", stock: 1, min: 1, reorderQty: 1, unitCost: 420, location: "Surgical Store · L-02", supplierId: "v-alcon", unit: "ea" },
    { id: "PT-1012", sku: "TOP-REF-FLT-3", name: "Autorefractor dust filter kit", category: "Preventive", stock: 5, min: 2, reorderQty: 6, unitCost: 72, location: "Optics Store · D-03", supplierId: "v-topcon", unit: "kit" },
    { id: "PT-1013", sku: "ALC-SUR-TRAY-05", name: "Surgical instrument sterilization tray", category: "Surgical", stock: 12, min: 6, reorderQty: 12, unitCost: 30, location: "Surgical Store · C-03", supplierId: "v-alcon", unit: "ea" },
    { id: "PT-1014", sku: "ZEI-OCT-CAL-01", name: "OCT calibration phantom", category: "Calibration", stock: 1, min: 1, reorderQty: 1, unitCost: 2800, location: "Imaging Cabinet · C-08", supplierId: "v-zeiss", unit: "ea" },
    { id: "PT-1015", sku: "GEN-ESD-KIT-01", name: "ESD service kit", category: "Tools", stock: 4, min: 2, reorderQty: 4, unitCost: 120, location: "Workshop · W-01", supplierId: "v-parts", unit: "kit" },
    { id: "PT-1016", sku: "FLK-OPT-REF-01", name: "Reference test eye and calibration target", category: "Calibration", stock: 2, min: 1, reorderQty: 2, unitCost: 890, location: "Workshop · W-02", supplierId: "v-fluke", unit: "ea" }
  ],

  tickets: [
    seedTicket({ id: "TK-3301", deviceId: "AST-1009", reportedBy: "Visual field lead — D. Okafor", createdAt: ago(10), issue: "Fixation monitor drops out mid-test; visual field queue is stalled.", title: "Perimeter fixation monitor failure", category: "Electrical", severity: "Critical", status: "Converted", workOrderId: "WO-4046", downtimeImpact: "Visual field testing paused for half a day.", safetyNotes: "Stop testing if the fixation monitor loses power." }),
    seedTicket({ id: "TK-3302", deviceId: "AST-1016", reportedBy: "Optometrist — A. Brooks", createdAt: ago(16), issue: "Cross-cylinder dial will not click into its detents during refraction.", title: "Phoropter dial detent failure", category: "Mechanical", severity: "High", status: "Converted", workOrderId: "WO-4036" }),
    seedTicket({ id: "TK-3303", deviceId: "AST-1008", reportedBy: "Imaging lead — J. Wu", createdAt: ago(20), issue: "OCT-A scans show motion artifact and unusual module noise.", title: "OCT-A module signal drift", category: "Controls", severity: "High", status: "Converted", workOrderId: "WO-4044" }),
    seedTicket({ id: "TK-3304", deviceId: "AST-1004", reportedBy: "Theatre nurse — S. Iqbal", createdAt: ago(28), issue: "Phaco aspiration fluctuates during cortex removal.", title: "Phaco aspiration fluctuation", category: "Mechanical", severity: "High", status: "Converted", workOrderId: "WO-4041" }),
    seedTicket({ id: "TK-3305", deviceId: "AST-1007", reportedBy: "Glaucoma clinic — M. Chen", createdAt: ago(34), issue: "Tonometer readings drift 3–4 mmHg between fellow eyes.", title: "Tonometer reading drift", category: "Controls", severity: "Medium", status: "Triaged" }),
    seedTicket({ id: "TK-3306", deviceId: "AST-1001", reportedBy: "Clinic coordinator — T. Walsh", createdAt: ago(44), issue: "Slit lamp bulb flickers at high magnification.", title: "Slit lamp bulb flicker", category: "Electrical", severity: "Low", status: "Closed" }),
    seedTicket({ id: "TK-3307", deviceId: "AST-1013", reportedBy: "Ultrasound clinic — H. Osei", createdAt: ago(3), issue: "A-scan probe cover cracked during cleaning; probe still images correctly.", title: "A-scan probe cover cracked", category: "Safety", severity: "Medium", status: "New" })
  ],

  compliance: [
    { id: "DOC-101", name: "ISO 13485:2016 Medical Device Quality Management System", category: "Regulatory", standard: "ISO 13485", owner: "Sofia Alvarez", expiry: d(220), status: "Valid", version: "Rev 4.2" },
    { id: "DOC-102", name: "ISO 9001:2015 Quality Management Certification", category: "Regulatory", standard: "ISO 9001", owner: "Sofia Alvarez", expiry: d(48), status: "Expiring", version: "2026" },
    { id: "DOC-103", name: "FDA 21 CFR 820 Service and Complaint Records", category: "Regulatory", standard: "21 CFR 820", owner: "Sofia Alvarez", expiry: d(310), status: "Valid", version: "Rev 2.1" },
    { id: "DOC-104", name: "Laser Safety Program & Authorized Operators", category: "Certificate", standard: "ANSI Z136.1", owner: "Omar Farouk", expiry: d(12), status: "Expiring", version: "2026-Q4" },
    { id: "DOC-105", name: "Infection Control & Instrument Reprocessing Policy", category: "Policy", standard: "CDC / WHO guidance", owner: "Priya Nair", expiry: d(90), status: "Valid", version: "Rev 1.6" },
    { id: "DOC-106", name: "CAPA-2026-014 — Recurring OCT-A signal drift", category: "CAPA", standard: "ISO 13485 §8.5", owner: "Layla Haddad", expiry: null, status: "Open", linkedDeviceId: "AST-1008", version: "Open" },
    { id: "DOC-107", name: "CAPA-2026-009 — Slit lamp bulb supplier trend", category: "CAPA", standard: "ISO 13485 §8.5", owner: "Priya Nair", expiry: null, status: "Closed", linkedDeviceId: "AST-1001", version: "Closed" },
    { id: "DOC-108", name: "Field Safety Notice — Tonometer probe tip lot 26-08", category: "Recall", standard: "Supplier Safety Notice", owner: "Sofia Alvarez", expiry: null, status: "Open", linkedDeviceId: "AST-1007", version: "FSN-2026-08" },
    { id: "DOC-109", name: "Preventive Maintenance Procedure — Ophthalmic Imaging", category: "Policy", standard: "Internal SOP-114", owner: "Marcus Reed", expiry: d(365), status: "Valid", version: "Rev 2.3" },
    { id: "DOC-110", name: "Technician Training Matrix — Ophthalmic Systems", category: "Training", standard: "ISO 13485 §6.2", owner: "Layla Haddad", expiry: d(30), status: "Expiring", version: "2026" },
    { id: "DOC-111", name: "Vendor Qualification — Fluke Biomedical", category: "Certificate", standard: "ISO/IEC 17025", owner: "Sofia Alvarez", expiry: d(-20), status: "Expired", version: "2025" },
    { id: "DOC-112", name: "Radiation Safety — Ophthalmic Laser Use", category: "Regulatory", standard: "ANSI Z136.1", owner: "Sofia Alvarez", expiry: d(180), status: "Valid", version: "Rev 3.0" }
  ],

  audit: [
    { id: "AU-9001", at: ago(1), actor: "Omar Farouk", action: "Completed work order", target: "WO-4042", detail: "Tonometer calibration verification signed off", type: "complete" },
    { id: "AU-9002", at: ago(2), actor: "Priya Nair", action: "Updated work order", target: "WO-4045", detail: "Checklist item completed: Clean objective lens and air vents", type: "update" },
    { id: "AU-9003", at: ago(4), actor: "Layla Haddad", action: "Approved purchase", target: "PR-7781", detail: "Heidelberg OCT-A module — $6,200", type: "approve" },
    { id: "AU-9004", at: ago(6), actor: "Marcus Reed", action: "Added downtime", target: "AST-1009", detail: "6.5 hours downtime recorded for perimeter fault", type: "update" },
    { id: "AU-9005", at: ago(9), actor: "System", action: "SLA escalation", target: "WO-4046", detail: "Critical perimeter work order exceeded 4-hour response target", type: "update" },
    { id: "AU-9006", at: ago(12), actor: "Sofia Alvarez", action: "Linked recall notice", target: "AST-1007", detail: "Field safety notice FSN-2026-08 linked to tonometer", type: "update" },
    { id: "AU-9007", at: ago(18), actor: "Priya Nair", action: "Created work order", target: "WO-4040", detail: "Quarterly YAG laser safety inspection", type: "create" },
    { id: "AU-9008", at: ago(24), actor: "Layla Haddad", action: "Exported report", target: "PM Compliance — November", detail: "PDF export of monthly PM compliance", type: "export" },
    { id: "AU-9009", at: ago(30), actor: "Omar Farouk", action: "Updated asset", target: "AST-1016", detail: "Status changed to Operational with temporary lens holder", type: "update" },
    { id: "AU-9010", at: ago(36), actor: "Sofia Alvarez", action: "Uploaded certificate", target: "DOC-104", detail: "Laser safety test records for Q4", type: "create" },
    { id: "AU-9011", at: ago(48), actor: "Marcus Reed", action: "Completed work order", target: "WO-4039", detail: "Phaco handpiece bearing replacement signed by theatre lead", type: "complete" },
    { id: "AU-9012", at: ago(54), actor: "Layla Haddad", action: "Changed permission", target: "TM-05", detail: "Viewer upgraded to Manager role", type: "update" },
    { id: "AU-9013", at: ago(60), actor: "System", action: "Low stock alert", target: "PT-1005", detail: "Tonometer probe tips below minimum (1 / 4)", type: "update" },
    { id: "AU-9014", at: ago(72), actor: "Daniel Kim", action: "Added service note", target: "AST-1009", detail: "OEM diagnostic uploaded; fixation board replacement pending", type: "create" }
  ],

  notifications: [
    { id: "NT-801", title: "Critical work order SLA breached", detail: "WO-4046 perimeter fault has been open 9h against a 4h SLA.", at: ago(1), type: "critical", read: false, href: "/work-orders/WO-4046" },
    { id: "NT-802", title: "PM overdue on Cirrus OCT", detail: "Annual PM for AST-1002 is 7 days overdue.", at: ago(3), type: "warning", read: false, href: "/preventive" },
    { id: "NT-803", title: "Low stock: tonometer probe tips", detail: "1 box remaining, minimum is 4. Reorder point reached.", at: ago(5), type: "warning", read: false, href: "/inventory" },
    { id: "NT-804", title: "Service contract expiring", detail: "ZEISS OCT & Fundus Imaging Service Agreement ends in 28 days.", at: ago(20), type: "info", read: true, href: "/vendors" },
    { id: "NT-805", title: "Calibration certificate expiring", detail: "Laser safety records expire in 12 days.", at: ago(26), type: "info", read: true, href: "/compliance" },
    { id: "NT-806", title: "Work order completed", detail: "WO-4042 Tonometer calibration passed all test pressures.", at: ago(6), type: "success", read: true, href: "/work-orders/WO-4042" }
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
