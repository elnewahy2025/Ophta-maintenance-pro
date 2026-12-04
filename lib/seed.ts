import type { AppState } from "./types";
import { ago, d } from "./utils";

export const seedState: AppState = {
  users: [],
  sites: [
    { id: "site-main", name: "Meridian Eye Institute — Downtown", short: "Downtown", address: "400 Meridian Ave, Suite 1200", kind: "Clinic" },
    { id: "site-north", name: "Meridian Eye Institute — Northside", short: "Northside", address: "88 Northpark Blvd, Building C", kind: "Satellite" },
    { id: "site-surgery", name: "Meridian Surgery Center", short: "Surgery Center", address: "1200 Vision Pkwy, Level 2", kind: "Surgical Center" }
  ],

  vendors: [
    { id: "v-zeiss", name: "ZEISS Medical", type: "OEM", contact: "Elena Voss", email: "service@zeiss-med.example", phone: "+1 (800) 555-0142", rating: 4.8, responseHours: 4, city: "Dublin, CA" },
    { id: "v-topcon", name: "Topcon Healthcare", type: "OEM", contact: "Ravi Menon", email: "support@topcon.example", phone: "+1 (800) 555-0188", rating: 4.5, responseHours: 8, city: "Oakland, NJ" },
    { id: "v-alcon", name: "Alcon Surgical", type: "OEM", contact: "Grace Whitfield", email: "fieldservice@alcon.example", phone: "+1 (800) 555-0117", rating: 4.7, responseHours: 2, city: "Fort Worth, TX" },
    { id: "v-jj", name: "Johnson & Johnson Vision", type: "OEM", contact: "Peter Lang", email: "catalys@jnjvision.example", phone: "+1 (800) 555-0199", rating: 4.3, responseHours: 6, city: "Jacksonville, FL" },
    { id: "v-lumenis", name: "Lumenis", type: "OEM", contact: "Ana Sokolov", email: "laserservice@lumenis.example", phone: "+1 (800) 555-0176", rating: 4.1, responseHours: 12, city: "San Jose, CA" },
    { id: "v-haag", name: "Haag-Streit", type: "OEM", contact: "Lukas Baum", email: "service@haagstreit.example", phone: "+1 (800) 555-0164", rating: 4.6, responseHours: 10, city: "Köniz, CH" },
    { id: "v-cal", name: "Precision Cal Labs", type: "Calibration Lab", contact: "Maya Torres", email: "lab@precisioncal.example", phone: "+1 (888) 555-0121", rating: 4.9, responseHours: 24, city: "Austin, TX" },
    { id: "v-parts", name: "OptiParts Direct", type: "Parts Supplier", contact: "Chris Doyle", email: "orders@optiparts.example", phone: "+1 (877) 555-0135", rating: 4.2, responseHours: 18, city: "Louisville, KY" },
    { id: "v-nidek", name: "Nidek", type: "OEM", contact: "Kenji Mori", email: "service@nidek.example", phone: "+1 (800) 555-0151", rating: 4.4, responseHours: 9, city: "Fremont, CA" },
    { id: "v-quantel", name: "Quantel Medical", type: "OEM", contact: "Claire Dubois", email: "support@quantel.example", phone: "+1 (800) 555-0173", rating: 4.0, responseHours: 16, city: "Boise, ID" }
  ],

  contracts: [
    { id: "CT-2041", vendorId: "v-zeiss", title: "ZEISS Diagnostics AMC — OCT & Biometry", type: "AMC", start: d(-240), end: d(120), value: 48000, coverage: "Parts, labor, 2 PM visits, priority response", slaHours: 4, status: "Active" },
    { id: "CT-2042", vendorId: "v-alcon", title: "Alcon Surgical Laser Service Agreement", type: "Service", start: d(-330), end: d(28), value: 96000, coverage: "Excimer & femtosecond systems, 24/7 hotline", slaHours: 2, status: "Expiring" },
    { id: "CT-2043", vendorId: "v-topcon", title: "Topcon Diagnostic Fleet AMC", type: "AMC", start: d(-180), end: d(210), value: 32000, coverage: "Fundus camera, autorefractor, tonometer", slaHours: 8, status: "Active" },
    { id: "CT-2044", vendorId: "v-jj", title: "Catalys Femtosecond Warranty", type: "Warranty", start: d(-700), end: d(400), value: 0, coverage: "OEM parts and software updates", slaHours: 6, status: "Active" },
    { id: "CT-2045", vendorId: "v-lumenis", title: "Lumenis YAG & Laser Suite Support", type: "Service", start: d(-380), end: d(-14), value: 18000, coverage: "Annual PM and corrective labor", slaHours: 12, status: "Expired" },
    { id: "CT-2046", vendorId: "v-haag", title: "Haag-Streit Slit Lamp Care Plan", type: "AMC", start: d(-65), end: d(300), value: 8500, coverage: "Two slit lamps, annual PM, optics service", slaHours: 10, status: "Active" },
    { id: "CT-2047", vendorId: "v-cal", title: "Calibration & Electrical Safety Program", type: "Service", start: d(-120), end: d(60), value: 14600, coverage: "On-site calibration, NIST-traceable certificates", slaHours: 24, status: "Expiring" }
  ],

  devices: [
    { id: "AST-1001", tag: "OCT-1001", name: "Cirrus OCT 6000", manufacturer: "ZEISS", model: "Cirrus 6000", serial: "Z-C6K-88214", category: "OCT / Imaging", siteId: "site-main", department: "Imaging Suite", status: "Operational", criticality: "High", purchaseDate: d(-820), warrantyEnd: d(180), amcEnd: d(120), lastPm: d(-168), nextPm: d(12), usageHours: 6120, purchaseValue: 148000, vendorId: "v-zeiss", contractId: "CT-2041", notes: "Primary macular degeneration imaging unit. Calibration eye model stored in top drawer.", firmware: "v11.4.2" },
    { id: "AST-1002", tag: "FUN-1002", name: "Fundus Camera TRC-NW400", manufacturer: "Topcon", model: "TRC-NW400", serial: "TP-NW4-40217", category: "Fundus Imaging", siteId: "site-main", department: "Retina Clinic", status: "Operational", criticality: "High", purchaseDate: d(-1240), warrantyEnd: d(-120), amcEnd: d(210), lastPm: d(-96), nextPm: d(25), usageHours: 8740, purchaseValue: 62000, vendorId: "v-topcon", contractId: "CT-2043", notes: "Non-mydriatic mode preferred. Image artifact reported on nasal field.", firmware: "v4.1.9" },
    { id: "AST-1003", tag: "SLT-1003", name: "Slit Lamp BQ 900", manufacturer: "Haag-Streit", model: "BQ 900", serial: "HS-BQ9-30112", category: "Slit Lamp", siteId: "site-main", department: "Glaucoma Clinic", status: "Operational", criticality: "Medium", purchaseDate: d(-1580), warrantyEnd: d(-400), amcEnd: d(300), lastPm: d(-194), nextPm: d(-4), usageHours: 3420, purchaseValue: 31000, vendorId: "v-haag", contractId: "CT-2046", notes: "Illumination bulb replaced last quarter. PM overdue.", firmware: "n/a" },
    { id: "AST-1004", tag: "PHR-1004", name: "Phoropter RT-6100", manufacturer: "Nidek", model: "RT-6100", serial: "ND-RT6-77104", category: "Refraction", siteId: "site-main", department: "Refraction Bay 1", status: "Operational", criticality: "Medium", purchaseDate: d(-960), warrantyEnd: d(-60), amcEnd: d(-20), lastPm: d(-140), nextPm: d(40), usageHours: 11200, purchaseValue: 18500, vendorId: "v-nidek", notes: "Automated refraction lane. Dial tension within tolerance.", firmware: "v3.2.1" },
    { id: "AST-1005", tag: "ARK-1005", name: "Autorefractor KR-800", manufacturer: "Topcon", model: "KR-800", serial: "TP-KR8-55931", category: "Refraction", siteId: "site-main", department: "Refraction Bay 2", status: "Operational", criticality: "Medium", purchaseDate: d(-730), warrantyEnd: d(-30), amcEnd: d(210), lastPm: d(-52), nextPm: d(8), usageHours: 5270, purchaseValue: 14200, vendorId: "v-topcon", contractId: "CT-2043", notes: "Joystick drift reported by optometry staff. Parts on order.", firmware: "v2.8.0" },
    { id: "AST-1006", tag: "BIO-1006", name: "IOLMaster 700", manufacturer: "ZEISS", model: "IOLMaster 700", serial: "Z-IOL-21408", category: "Biometry", siteId: "site-surgery", department: "Pre-op", status: "Operational", criticality: "High", purchaseDate: d(-610), warrantyEnd: d(300), amcEnd: d(120), lastPm: d(-175), nextPm: d(19), usageHours: 3980, purchaseValue: 92000, vendorId: "v-zeiss", contractId: "CT-2041", notes: "Swept-source biometry. Validation after service passed.", firmware: "v3.6.0" },
    { id: "AST-1007", tag: "VF-1007", name: "Humphrey Field Analyzer 3", manufacturer: "ZEISS", model: "HFA3 840", serial: "Z-HFA-44012", category: "Perimetry", siteId: "site-main", department: "Glaucoma Clinic", status: "In Maintenance", criticality: "High", purchaseDate: d(-1450), warrantyEnd: d(-310), amcEnd: d(120), lastPm: d(-370), nextPm: d(-7), usageHours: 9630, purchaseValue: 68000, vendorId: "v-zeiss", contractId: "CT-2041", notes: "Annual PM in progress. Bowl surface requires cleaning; fixation monitor alignment.", firmware: "v2.9.4" },
    { id: "AST-1008", tag: "YAG-1008", name: "Selecta Duet YAG Laser", manufacturer: "Lumenis", model: "Selecta Duet", serial: "LM-SD-66190", category: "Laser", siteId: "site-surgery", department: "Laser Suite", status: "In Maintenance", criticality: "High", purchaseDate: d(-1080), warrantyEnd: d(-280), amcEnd: d(-14), lastPm: d(-210), nextPm: d(2), usageHours: 2140, purchaseValue: 135000, vendorId: "v-lumenis", contractId: "CT-2045", notes: "Q-switch energy trending low. Service contract expired — renewal pending.", firmware: "v7.0.5" },
    { id: "AST-1009", tag: "EXC-1009", name: "WaveLight EX500 Excimer", manufacturer: "Alcon", model: "WaveLight EX500", serial: "AL-EX5-30087", category: "Surgical Laser", siteId: "site-surgery", department: "OR 1", status: "Fault", criticality: "High", purchaseDate: d(-1560), warrantyEnd: d(-500), amcEnd: d(28), lastPm: d(-58), nextPm: d(30), usageHours: 4860, purchaseValue: 385000, vendorId: "v-alcon", contractId: "CT-2042", notes: "Fluence drift and beam uniformity fault. OEM field engineer dispatched.", firmware: "v5.12.1" },
    { id: "AST-1010", tag: "FS-1010", name: "Catalys Femtosecond Laser", manufacturer: "J&J Vision", model: "Catalys", serial: "JJ-CAT-88201", category: "Surgical Laser", siteId: "site-surgery", department: "OR 2", status: "Operational", criticality: "High", purchaseDate: d(-700), warrantyEnd: d(400), amcEnd: d(400), lastPm: d(-130), nextPm: d(50), usageHours: 2760, purchaseValue: 420000, vendorId: "v-jj", contractId: "CT-2044", notes: "Laser alignment inspection due next quarter.", firmware: "v6.4.0" },
    { id: "AST-1011", tag: "MIC-1011", name: "OPMI Lumera 700 Microscope", manufacturer: "ZEISS", model: "OPMI Lumera 700", serial: "Z-OPM-19934", category: "Surgical Microscope", siteId: "site-surgery", department: "OR 1", status: "Operational", criticality: "High", purchaseDate: d(-1900), warrantyEnd: d(-600), amcEnd: d(120), lastPm: d(-164), nextPm: d(16), usageHours: 7310, purchaseValue: 240000, vendorId: "v-zeiss", contractId: "CT-2041", notes: "Illumination module replaced. Optics cleaned and aligned.", firmware: "v4.0.3" },
    { id: "AST-1012", tag: "US-1012", name: "Compact Touch A/B Ultrasound", manufacturer: "Quantel", model: "Compact Touch", serial: "QT-CT-31042", category: "Ultrasound", siteId: "site-main", department: "Imaging Suite", status: "Operational", criticality: "Medium", purchaseDate: d(-1320), warrantyEnd: d(-220), amcEnd: d(-40), lastPm: d(-320), nextPm: d(33), usageHours: 4480, purchaseValue: 48000, vendorId: "v-quantel", notes: "Probe cable strain relief inspected. No action required.", firmware: "v2.2.7" },
    { id: "AST-1013", tag: "TON-1013", name: "TonoPen 7CR Tonometer", manufacturer: "Reichert", model: "7CR", serial: "RC-7CR-50127", category: "Tonometry", siteId: "site-main", department: "Glaucoma Clinic", status: "Operational", criticality: "Medium", purchaseDate: d(-860), warrantyEnd: d(-140), amcEnd: d(210), lastPm: d(-188), nextPm: d(-2), usageHours: 6840, purchaseValue: 9500, vendorId: "v-topcon", contractId: "CT-2043", notes: "Probe calibration verification overdue. Replacement probes in stock.", firmware: "v1.9.2" },
    { id: "AST-1014", tag: "TOP-1014", name: "E300 Corneal Topographer", manufacturer: "Medmont", model: "E300", serial: "MD-E3-77310", category: "Topography", siteId: "site-north", department: "Contact Lens Clinic", status: "Operational", criticality: "Medium", purchaseDate: d(-580), warrantyEnd: d(160), amcEnd: d(160), lastPm: d(-140), nextPm: d(64), usageHours: 2910, purchaseValue: 22000, vendorId: "v-parts", notes: "Software upgraded to v9.2. Contact lens fitting maps validated.", firmware: "v9.2" },
    { id: "AST-1015", tag: "SPC-1015", name: "CellChek 20 Specular Microscope", manufacturer: "Konan", model: "CellChek 20", serial: "KN-CC2-11209", category: "Cornea", siteId: "site-north", department: "Cornea Clinic", status: "Operational", criticality: "Low", purchaseDate: d(-1040), warrantyEnd: d(-70), amcEnd: d(-70), lastPm: d(-155), nextPm: d(21), usageHours: 1870, purchaseValue: 38000, vendorId: "v-parts", notes: "Installation acceptance test completed. Low utilization.", firmware: "v2.0.6" },
    { id: "AST-1016", tag: "OCTA-1016", name: "AngioVue OCT-A", manufacturer: "Optovue", model: "AngioVue", serial: "OV-AV-66018", category: "OCT / Imaging", siteId: "site-main", department: "Retina Clinic", status: "Operational", criticality: "High", purchaseDate: d(-680), warrantyEnd: d(40), amcEnd: d(40), lastPm: d(-120), nextPm: d(5), usageHours: 3320, purchaseValue: 112000, vendorId: "v-zeiss", notes: "Intermittent software crash during angiography capture. Ticket open.", firmware: "v2024.2" },
    { id: "AST-1017", tag: "PER-1017", name: "Octopus 900 Perimeter", manufacturer: "Haag-Streit", model: "Octopus 900", serial: "HS-OP9-44031", category: "Perimetry", siteId: "site-north", department: "Glaucoma Clinic", status: "Operational", criticality: "Medium", purchaseDate: d(-1180), warrantyEnd: d(-150), amcEnd: d(300), lastPm: d(-181), nextPm: d(44), usageHours: 5410, purchaseValue: 54000, vendorId: "v-haag", contractId: "CT-2046", notes: "Bowl cleaned and calibrated during last PM.", firmware: "v4.8.1" },
    { id: "AST-1018", tag: "SLT-1018", name: "Slit Lamp SL 800", manufacturer: "ZEISS", model: "SL 800", serial: "Z-SL8-60024", category: "Slit Lamp", siteId: "site-north", department: "Primary Eye Care", status: "Operational", criticality: "Low", purchaseDate: d(-300), warrantyEnd: d(430), amcEnd: d(430), lastPm: d(-150), nextPm: d(28), usageHours: 940, purchaseValue: 26000, vendorId: "v-zeiss", notes: "New unit. Under OEM warranty.", firmware: "n/a" }
  ],

  team: [
    { id: "TM-01", name: "Layla Haddad", initials: "LH", role: "Biomedical Engineering Manager", email: "layla.haddad@meridianeye.example", phone: "+1 (555) 010-2201", specialties: ["Program leadership", "ISO 13485", "Capital planning"], certifications: [{ name: "ISO 13485 Lead Auditor", expiry: d(220) }, { name: "CBET", expiry: d(400) }], activeJobs: 3, utilization: 72, status: "Available" },
    { id: "TM-02", name: "Omar Farouk", initials: "OF", role: "Senior Biomedical Technician", email: "omar.farouk@meridianeye.example", phone: "+1 (555) 010-2202", specialties: ["OCT", "Refraction", "Electrical safety"], certifications: [{ name: "CBET", expiry: d(150) }, { name: "ZEISS OCT Service", expiry: d(45) }], activeJobs: 4, utilization: 88, status: "On Job" },
    { id: "TM-03", name: "Priya Nair", initials: "PN", role: "Ophthalmic Equipment Specialist", email: "priya.nair@meridianeye.example", phone: "+1 (555) 010-2203", specialties: ["Diagnostics", "Perimetry", "Laser safety"], certifications: [{ name: "Certified Laser Safety Officer", expiry: d(90) }, { name: "Topcon Diagnostics", expiry: d(-10) }], activeJobs: 5, utilization: 94, status: "On Job" },
    { id: "TM-04", name: "Marcus Reed", initials: "MR", role: "Surgical Systems Technician", email: "marcus.reed@meridianeye.example", phone: "+1 (555) 010-2204", specialties: ["Excimer", "Femtosecond", "OR integration"], certifications: [{ name: "Alcon Service Certification", expiry: d(310) }, { name: "NFPA 99 Electrical", expiry: d(60) }], activeJobs: 3, utilization: 81, status: "On Job" },
    { id: "TM-05", name: "Sofia Alvarez", initials: "SA", role: "Quality & Compliance Officer", email: "sofia.alvarez@meridianeye.example", phone: "+1 (555) 010-2205", specialties: ["Regulatory", "CAPA", "Audit readiness"], certifications: [{ name: "EU MDR Specialist", expiry: d(500) }, { name: "ISO 13485 Lead Auditor", expiry: d(220) }], activeJobs: 2, utilization: 58, status: "Available" },
    { id: "TM-06", name: "Daniel Kim", initials: "DK", role: "OEM Field Service Engineer", email: "daniel.kim@zeiss-med.example", phone: "+1 (555) 010-2206", specialties: ["ZEISS surgical", "OCT", "Field service"], certifications: [{ name: "ZEISS Surgical Systems", expiry: d(365) }], activeJobs: 1, utilization: 40, status: "Available" }
  ],

  workOrders: [
    {
      id: "WO-4046", title: "Excimer fluence drift and beam uniformity fault", type: "Corrective", deviceId: "AST-1009", priority: "Critical", status: "In Progress", assigneeId: "TM-04",
      createdAt: ago(9), dueAt: d(0), description: "OR team reported unstable ablation depth and a beam uniformity warning during calibration. System locked out. OEM field engineer dispatched under Alcon SLA.",
      checklist: [
        { id: "c1", label: "Lock out laser and verify energy dump", done: true },
        { id: "c2", label: "Run fluence diagnostic and capture trend", done: true },
        { id: "c3", label: "Inspect gas module and optical path", done: false },
        { id: "c4", label: "Replace beam homogenizer if out of spec", done: false },
        { id: "c5", label: "Fluence verification across 6 points", done: false },
        { id: "c6", label: "Surgeon approval and release to OR 1", done: false }
      ],
      parts: [{ partId: "PT-1004", qty: 1 }], laborHours: 4.5, cost: 2100, downtimeHours: 6.5, slaHours: 4
    },
    {
      id: "WO-4045", title: "Annual preventive maintenance — HFA3 840", type: "Preventive", deviceId: "AST-1007", priority: "High", status: "In Progress", assigneeId: "TM-03",
      createdAt: ago(30), dueAt: d(-7), description: "Overdue annual PM. Clean bowl, verify fixation monitor, check chin rest and printer, run calibration and patient data backup.",
      checklist: [
        { id: "c1", label: "Back up patient database and settings", done: true },
        { id: "c2", label: "Clean bowl and trial lens set", done: true },
        { id: "c3", label: "Verify fixation monitor alignment", done: false },
        { id: "c4", label: "Run 24-2 SITA calibration", done: false },
        { id: "c5", label: "Electrical safety test (chassis leakage)", done: false }
      ],
      parts: [{ partId: "PT-1012", qty: 2 }], laborHours: 3, cost: 420, downtimeHours: 4, slaHours: 24
    },
    {
      id: "WO-4044", title: "Q-switch energy calibration and AMC renewal", type: "Calibration", deviceId: "AST-1008", priority: "High", status: "On Hold", assigneeId: "TM-02",
      createdAt: ago(52), dueAt: d(1), description: "YAG energy output below target at 2.5 mJ setting. Replacement Q-switch module required. Contract expired; vendor quote awaiting approval.",
      checklist: [
        { id: "c1", label: "Measure output at 1.0 / 2.0 / 3.0 mJ", done: true },
        { id: "c2", label: "Confirm Q-switch module failure with OEM", done: true },
        { id: "c3", label: "Receive approved purchase order", done: false },
        { id: "c4", label: "Install module and recalibrate", done: false },
        { id: "c5", label: "Issue calibration certificate", done: false }
      ],
      parts: [{ partId: "PT-1002", qty: 1 }], laborHours: 2, cost: 0, downtimeHours: 18, slaHours: 12
    },
    {
      id: "WO-4043", title: "Six-month PM — Cirrus 6000 OCT", type: "Preventive", deviceId: "AST-1001", priority: "Medium", status: "Open", assigneeId: "TM-02",
      createdAt: ago(24), dueAt: d(3), description: "Scheduled six-month service: optics inspection, reference arm verification, software health check, calibration eye scan and data backup.",
      checklist: [
        { id: "c1", label: "Back up scan database", done: false },
        { id: "c2", label: "Clean external optics and chin rest", done: false },
        { id: "c3", label: "Verify reference arm signal", done: false },
        { id: "c4", label: "Scan calibration eye model", done: false },
        { id: "c5", label: "Customer sign-off", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 24
    },
    {
      id: "WO-4042", title: "Tonometer probe calibration verification", type: "Calibration", deviceId: "AST-1013", priority: "Medium", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(80), dueAt: d(-1), completedAt: ago(6), description: "Verified TonoPen against reference manometer at 15 / 20 / 25 mmHg. All readings within ±1 mmHg. New probe lot verified.",
      checklist: [
        { id: "c1", label: "Verify reference manometer certificate", done: true },
        { id: "c2", label: "Test three pressure points", done: true },
        { id: "c3", label: "Document probe lot and results", done: true },
        { id: "c4", label: "Apply calibration sticker", done: true }
      ],
      parts: [{ partId: "PT-1007", qty: 3 }], laborHours: 1.2, cost: 135, downtimeHours: 0.5, slaHours: 48, signedBy: "Layla Haddad"
    },
    {
      id: "WO-4041", title: "Fundus image artifact investigation", type: "Corrective", deviceId: "AST-1002", priority: "Medium", status: "In Progress", assigneeId: "TM-03",
      createdAt: ago(71), dueAt: d(2), description: "Intermittent dark band on nasal field images. Cleaned objective, reseated camera cable, monitoring for recurrence.",
      checklist: [
        { id: "c1", label: "Reproduce artifact with test eye", done: true },
        { id: "c2", label: "Clean objective lens and mirror", done: true },
        { id: "c3", label: "Inspect and reseat camera harness", done: true },
        { id: "c4", label: "Capture 5 reference images", done: false }
      ],
      parts: [], laborHours: 1.5, cost: 0, downtimeHours: 1, slaHours: 48
    },
    {
      id: "WO-4040", title: "Femtosecond laser alignment inspection", type: "Inspection", deviceId: "AST-1010", priority: "High", status: "Open", assigneeId: "TM-04",
      createdAt: ago(18), dueAt: d(5), description: "Quarterly laser alignment and optics inspection. Verify patient interface vacuum and docking sensors.",
      checklist: [
        { id: "c1", label: "Verify laser enclosure interlocks", done: false },
        { id: "c2", label: "Check beam alignment target", done: false },
        { id: "c3", label: "Test vacuum and docking sensors", done: false },
        { id: "c4", label: "Review error log with OEM", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 24
    },
    {
      id: "WO-4039", title: "Replace surgical microscope illumination module", type: "Corrective", deviceId: "AST-1011", priority: "High", status: "Completed", assigneeId: "TM-04",
      createdAt: ago(120), dueAt: d(-3), completedAt: ago(48), description: "Illumination output degraded to 62%. Replaced LED module, cleaned optics and verified color temperature.",
      checklist: [
        { id: "c1", label: "Confirm illumination output below spec", done: true },
        { id: "c2", label: "Replace LED illumination module", done: true },
        { id: "c3", label: "Verify color temperature and uniformity", done: true },
        { id: "c4", label: "OR staff acceptance test", done: true }
      ],
      parts: [{ partId: "PT-1005", qty: 1 }], laborHours: 3.5, cost: 1850, downtimeHours: 5, slaHours: 8, signedBy: "Marcus Reed"
    },
    {
      id: "WO-4038", title: "Topography software upgrade to v9.2", type: "Installation", deviceId: "AST-1014", priority: "Low", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(200), dueAt: d(-6), completedAt: ago(140), description: "Upgraded Medmont E300 software, migrated patient maps and validated calibration with test eye.",
      checklist: [
        { id: "c1", label: "Back up patient database", done: true },
        { id: "c2", label: "Install v9.2 and drivers", done: true },
        { id: "c3", label: "Validate topography on test eye", done: true },
        { id: "c4", label: "Train contact lens staff", done: true }
      ],
      parts: [], laborHours: 2, cost: 0, downtimeHours: 2, slaHours: 72, signedBy: "Omar Farouk"
    },
    {
      id: "WO-4037", title: "Surgical suite electrical safety inspection", type: "Inspection", deviceId: "AST-1009", priority: "Medium", status: "Open", assigneeId: "TM-02",
      createdAt: ago(40), dueAt: d(7), description: "Annual NFPA 99 / IEC 60601 electrical safety testing for OR 1 equipment. Coordinate with OR schedule.",
      checklist: [
        { id: "c1", label: "Schedule OR downtime window", done: false },
        { id: "c2", label: "Chassis leakage current test", done: false },
        { id: "c3", label: "Ground resistance test", done: false },
        { id: "c4", label: "Apply safety inspection labels", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 72
    },
    {
      id: "WO-4036", title: "Autorefractor joystick drift repair", type: "Corrective", deviceId: "AST-1005", priority: "Medium", status: "On Hold", assigneeId: "TM-03",
      createdAt: ago(96), dueAt: d(4), description: "Joystick drifts vertically after centering. Replacement joystick assembly on order from Topcon; temporary workaround in place.",
      checklist: [
        { id: "c1", label: "Confirm drift with service mode", done: true },
        { id: "c2", label: "Order joystick assembly", done: true },
        { id: "c3", label: "Install assembly and calibrate", done: false },
        { id: "c4", label: "Verify centering accuracy", done: false }
      ],
      parts: [{ partId: "PT-1009", qty: 1 }], laborHours: 1, cost: 0, downtimeHours: 0, slaHours: 48
    },
    {
      id: "WO-4035", title: "IOLMaster validation after OEM service", type: "Calibration", deviceId: "AST-1006", priority: "High", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(260), dueAt: d(-8), completedAt: ago(220), description: "Post-service validation using model eye. Axial length repeatability within 0.02 mm. Keratometry within 0.1 D.",
      checklist: [
        { id: "c1", label: "Verify service report and parts", done: true },
        { id: "c2", label: "Run model eye validation", done: true },
        { id: "c3", label: "Compare against historical baseline", done: true },
        { id: "c4", label: "Attach certificate to asset record", done: true }
      ],
      parts: [], laborHours: 2, cost: 0, downtimeHours: 2, slaHours: 24, signedBy: "Layla Haddad"
    },
    {
      id: "WO-4034", title: "Slit lamp illumination flicker repair", type: "Corrective", deviceId: "AST-1003", priority: "Medium", status: "Completed", assigneeId: "TM-03",
      createdAt: ago(340), dueAt: d(-12), completedAt: ago(310), description: "Replaced failing halogen bulb and cleaned illumination path. Output measured within specification.",
      checklist: [
        { id: "c1", label: "Confirm flicker with spare bulb", done: true },
        { id: "c2", label: "Replace bulb and align filament", done: true },
        { id: "c3", label: "Measure illumination output", done: true },
        { id: "c4", label: "Clean optics", done: true }
      ],
      parts: [{ partId: "PT-1003", qty: 1 }], laborHours: 1, cost: 95, downtimeHours: 1, slaHours: 48, signedBy: "Priya Nair"
    },
    {
      id: "WO-4033", title: "AngioVue software crash during capture", type: "Corrective", deviceId: "AST-1016", priority: "High", status: "Open", assigneeId: "TM-02",
      createdAt: ago(14), dueAt: d(2), description: "Workstation crashes intermittently when starting angiography capture. Review event logs and reinstall capture service; escalate to OEM if recurring.",
      checklist: [
        { id: "c1", label: "Export application and system logs", done: false },
        { id: "c2", label: "Verify disk health and free space", done: false },
        { id: "c3", label: "Reinstall capture service", done: false },
        { id: "c4", label: "Run 3 test captures", done: false }
      ],
      parts: [], laborHours: 0, cost: 0, downtimeHours: 0, slaHours: 24
    },
    {
      id: "WO-4032", title: "Perimeter bowl cleaning and calibration", type: "Preventive", deviceId: "AST-1017", priority: "Low", status: "Completed", assigneeId: "TM-03",
      createdAt: ago(420), dueAt: d(-20), completedAt: ago(400), description: "Cleaned perimeter bowl, replaced chin rest paper, verified fixation targets and ran normal calibration.",
      checklist: [
        { id: "c1", label: "Clean bowl with approved solution", done: true },
        { id: "c2", label: "Check fixation target LEDs", done: true },
        { id: "c3", label: "Run automatic calibration", done: true },
        { id: "c4", label: "Replace consumables", done: true }
      ],
      parts: [{ partId: "PT-1013", qty: 2 }], laborHours: 1.5, cost: 60, downtimeHours: 1, slaHours: 48, signedBy: "Priya Nair"
    },
    {
      id: "WO-4031", title: "Installation and acceptance testing — SL 800", type: "Installation", deviceId: "AST-1018", priority: "Medium", status: "Completed", assigneeId: "TM-02",
      createdAt: ago(720), dueAt: d(-35), completedAt: ago(690), description: "Installed new slit lamp at Northside Primary Eye Care. Verified optics, illumination, electrical safety and user training.",
      checklist: [
        { id: "c1", label: "Uncrate and assemble unit", done: true },
        { id: "c2", label: "Verify optical alignment", done: true },
        { id: "c3", label: "Electrical safety test", done: true },
        { id: "c4", label: "Clinical acceptance and training", done: true }
      ],
      parts: [], laborHours: 4, cost: 0, downtimeHours: 0, slaHours: 72, signedBy: "Layla Haddad"
    }
  ],

  pms: [
    { id: "PM-2001", deviceId: "AST-1001", title: "OCT six-month service", frequency: "Semi-annual", lastDone: d(-168), nextDue: d(12), assigneeId: "TM-02", active: true, estimatedHours: 2.5, checklist: ["Back up scan database", "Clean optics and chin rest", "Verify reference arm signal", "Scan calibration eye", "Firmware check"] },
    { id: "PM-2002", deviceId: "AST-1002", title: "Fundus camera PM", frequency: "Quarterly", lastDone: d(-65), nextDue: d(25), assigneeId: "TM-03", active: true, estimatedHours: 1.5, checklist: ["Clean objective and mirror", "Verify flash output", "Check camera alignment", "Image quality test"] },
    { id: "PM-2003", deviceId: "AST-1003", title: "Slit lamp PM & optics", frequency: "Annual", lastDone: d(-194), nextDue: d(-4), assigneeId: "TM-03", active: true, estimatedHours: 1, checklist: ["Clean optics", "Check illumination", "Verify slit width", "Electrical safety"] },
    { id: "PM-2004", deviceId: "AST-1005", title: "Autorefractor calibration", frequency: "Semi-annual", lastDone: d(-52), nextDue: d(8), assigneeId: "TM-02", active: true, estimatedHours: 1, checklist: ["Run model eye check", "Clean patient rest", "Verify printout", "Firmware check"] },
    { id: "PM-2005", deviceId: "AST-1006", title: "Biometer precision check", frequency: "Annual", lastDone: d(-175), nextDue: d(19), assigneeId: "TM-02", active: true, estimatedHours: 2, checklist: ["Model eye validation", "Back up database", "Clean optics", "Software health check"] },
    { id: "PM-2006", deviceId: "AST-1007", title: "Perimeter annual PM", frequency: "Annual", lastDone: d(-370), nextDue: d(-7), assigneeId: "TM-03", active: true, estimatedHours: 3, checklist: ["Clean bowl", "Verify fixation monitor", "Run calibration", "Back up patient data", "Electrical safety"] },
    { id: "PM-2007", deviceId: "AST-1008", title: "YAG laser PM & energy check", frequency: "Semi-annual", lastDone: d(-210), nextDue: d(2), assigneeId: "TM-02", active: true, estimatedHours: 2, checklist: ["Energy output test", "Clean optics", "Check aiming beam", "Interlock verification"] },
    { id: "PM-2008", deviceId: "AST-1009", title: "Excimer laser PM", frequency: "Semi-annual", lastDone: d(-58), nextDue: d(30), assigneeId: "TM-04", active: true, estimatedHours: 4, checklist: ["Fluence check", "Gas module inspection", "Beam uniformity", "Eye tracker test", "OEM diagnostics"] },
    { id: "PM-2009", deviceId: "AST-1011", title: "Surgical microscope service", frequency: "Annual", lastDone: d(-164), nextDue: d(16), assigneeId: "TM-04", active: true, estimatedHours: 3, checklist: ["Clean optics", "Check illumination", "Verify zoom/focus", "Balance check", "Electrical safety"] },
    { id: "PM-2010", deviceId: "AST-1013", title: "Tonometer verification", frequency: "Quarterly", lastDone: d(-88), nextDue: d(-2), assigneeId: "TM-02", active: true, estimatedHours: 1, checklist: ["Reference manometer test", "Probe lot verification", "Clean tip guard", "Calibration sticker"] },
    { id: "PM-2011", deviceId: "AST-1016", title: "OCT-A system PM", frequency: "Semi-annual", lastDone: d(-120), nextDue: d(5), assigneeId: "TM-03", active: true, estimatedHours: 2, checklist: ["Back up database", "Clean optics", "Verify angiography capture", "Workstation health check"] },
    { id: "PM-2012", deviceId: "AST-1018", title: "Slit lamp warranty PM", frequency: "Annual", lastDone: d(-150), nextDue: d(28), assigneeId: "TM-02", active: true, estimatedHours: 1, checklist: ["Clean optics", "Verify illumination", "Check mechanical stages", "Electrical safety"] }
  ],

  calibrations: [
    { id: "CAL-501", deviceId: "AST-1013", standard: "Reference manometer 0–50 mmHg", performedBy: "Omar Farouk", date: d(-1), nextDue: d(89), result: "Pass", certificate: "PC-2026-1184", notes: "All three pressure points within ±1 mmHg." },
    { id: "CAL-502", deviceId: "AST-1001", standard: "ZEISS calibration eye model", performedBy: "Omar Farouk", date: d(-168), nextDue: d(13), result: "Pass", certificate: "Z-CAL-88410", notes: "Signal strength 9.4/10; axial resolution nominal." },
    { id: "CAL-503", deviceId: "AST-1009", standard: "Alcon fluence test target", performedBy: "Daniel Kim", date: d(-58), nextDue: d(32), result: "Adjusted", certificate: "AL-FL-20991", notes: "Fluence adjusted +3%. Repeat drift observed; corrective WO open." },
    { id: "CAL-504", deviceId: "AST-1008", standard: "Lumenis energy meter", performedBy: "Omar Farouk", date: d(-210), nextDue: d(2), result: "Fail", certificate: "LM-YAG-77120", notes: "Output 18% below target at 2.5 mJ. Q-switch replacement required." },
    { id: "CAL-505", deviceId: "AST-1006", standard: "Model eye — axial length 23.50 mm", performedBy: "Omar Farouk", date: d(-220), nextDue: d(145), result: "Pass", certificate: "Z-IOL-33018", notes: "Post-service validation within 0.02 mm repeatability." },
    { id: "CAL-506", deviceId: "AST-1017", standard: "Octopus normal calibration", performedBy: "Priya Nair", date: d(-181), nextDue: d(184), result: "Pass", certificate: "HS-PER-50191", notes: "Fixation targets and bowl illumination verified." },
    { id: "CAL-507", deviceId: "AST-1002", standard: "Topcon resolution target", performedBy: "Priya Nair", date: d(-96), nextDue: d(89), result: "Pass", certificate: "TP-FUN-90812", notes: "Resolution within spec; artifact under investigation separately." },
    { id: "CAL-508", deviceId: "AST-1015", standard: "Konan calibration set", performedBy: "Omar Farouk", date: d(-155), nextDue: d(210), result: "Pass", certificate: "KN-SPC-21044", notes: "Cell density reference within tolerance." },
    { id: "CAL-509", deviceId: "AST-1014", standard: "Medmont calibration sphere", performedBy: "Omar Farouk", date: d(-140), nextDue: d(224), result: "Pass", certificate: "MD-TOP-44018", notes: "Post-upgrade topography validated." },
    { id: "CAL-510", deviceId: "AST-1010", standard: "J&J alignment target", performedBy: "Daniel Kim", date: d(-130), nextDue: d(50), result: "Pass", certificate: "JJ-FS-99210", notes: "Beam alignment and vacuum sensors verified." },
    { id: "CAL-511", deviceId: "AST-1011", standard: "Illumination lux meter", performedBy: "Marcus Reed", date: d(-48), nextDue: d(317), result: "Pass", certificate: "Z-MIC-22109", notes: "Illumination restored to 100% after module replacement." }
  ],

  parts: [
    { id: "PT-1001", sku: "ZEI-OCT-SPEC-01", name: "OCT spectrometer module", category: "Imaging", stock: 0, min: 1, reorderQty: 1, unitCost: 8400, location: "Central Store · A-12", supplierId: "v-zeiss", unit: "ea" },
    { id: "PT-1002", sku: "LUM-YAG-QS-04", name: "YAG Q-switch module", category: "Laser", stock: 0, min: 1, reorderQty: 1, unitCost: 6200, location: "Central Store · B-04", supplierId: "v-lumenis", unit: "ea" },
    { id: "PT-1003", sku: "HAA-SL-BULB-12", name: "Slit lamp halogen bulb 12V", category: "Consumable", stock: 8, min: 4, reorderQty: 8, unitCost: 95, location: "Imaging cabinet · C-02", supplierId: "v-haag", unit: "ea" },
    { id: "PT-1004", sku: "ALC-EX-BEAM-02", name: "Excimer beam homogenizer", category: "Laser", stock: 1, min: 1, reorderQty: 1, unitCost: 5400, location: "OR storage · L-01", supplierId: "v-alcon", unit: "ea" },
    { id: "PT-1005", sku: "ZEI-MIC-LED-07", name: "Microscope LED illumination module", category: "Surgical", stock: 1, min: 1, reorderQty: 1, unitCost: 1850, location: "OR storage · L-03", supplierId: "v-zeiss", unit: "ea" },
    { id: "PT-1006", sku: "TOP-FUN-PSU-03", name: "Fundus camera power supply", category: "Imaging", stock: 2, min: 1, reorderQty: 2, unitCost: 740, location: "Central Store · A-07", supplierId: "v-topcon", unit: "ea" },
    { id: "PT-1007", sku: "REI-TON-PROBE-50", name: "Tonometer probe tips (50 pack)", category: "Consumable", stock: 6, min: 8, reorderQty: 20, unitCost: 45, location: "Glaucoma cabinet · C-05", supplierId: "v-parts", unit: "box" },
    { id: "PT-1008", sku: "ZEI-OCT-REF-01", name: "OCT reference arm assembly", category: "Imaging", stock: 1, min: 1, reorderQty: 1, unitCost: 3100, location: "Central Store · A-14", supplierId: "v-zeiss", unit: "ea" },
    { id: "PT-1009", sku: "TOP-ARK-JOY-02", name: "Autorefractor joystick assembly", category: "Refraction", stock: 0, min: 1, reorderQty: 1, unitCost: 620, location: "Central Store · A-05", supplierId: "v-topcon", unit: "ea" },
    { id: "PT-1010", sku: "ZEI-CHIN-PAPER-10", name: "Chin rest paper rolls (10 pack)", category: "Consumable", stock: 24, min: 10, reorderQty: 20, unitCost: 18, location: "Clinical supply · C-01", supplierId: "v-parts", unit: "pack" },
    { id: "PT-1011", sku: "ALC-EX-GAS-01", name: "Excimer gas module", category: "Laser", stock: 1, min: 1, reorderQty: 1, unitCost: 4200, location: "OR storage · L-02", supplierId: "v-alcon", unit: "ea" },
    { id: "PT-1012", sku: "ZEI-FILTER-KIT-3", name: "Perimeter air filter kit", category: "Preventive", stock: 5, min: 2, reorderQty: 6, unitCost: 72, location: "Central Store · D-03", supplierId: "v-zeiss", unit: "kit" },
    { id: "PT-1013", sku: "HAA-PER-CHIN-05", name: "Perimeter chin rest paper (5 pack)", category: "Consumable", stock: 12, min: 6, reorderQty: 12, unitCost: 30, location: "Clinical supply · C-03", supplierId: "v-haag", unit: "pack" },
    { id: "PT-1014", sku: "QNT-US-PROBE-01", name: "A/B ultrasound probe", category: "Ultrasound", stock: 1, min: 1, reorderQty: 1, unitCost: 2800, location: "Imaging cabinet · C-08", supplierId: "v-quantel", unit: "ea" },
    { id: "PT-1015", sku: "GEN-ESD-KIT-01", name: "ESD service kit", category: "Tools", stock: 4, min: 2, reorderQty: 4, unitCost: 120, location: "Biomed workshop · W-01", supplierId: "v-parts", unit: "kit" },
    { id: "PT-1016", sku: "ZEI-CAL-EYE-01", name: "Calibration eye model", category: "Calibration", stock: 2, min: 1, reorderQty: 2, unitCost: 890, location: "Biomed workshop · W-02", supplierId: "v-zeiss", unit: "ea" }
  ],

  tickets: [
    { id: "TK-3301", deviceId: "AST-1009", reportedBy: "Dr. Nadia Saleh", createdAt: ago(10), issue: "Excimer beam uniformity alarm mid-case; procedure rescheduled.", severity: "Critical", status: "Converted", workOrderId: "WO-4046" },
    { id: "TK-3302", deviceId: "AST-1016", reportedBy: "Retina tech — A. Brooks", createdAt: ago(16), issue: "AngioVue workstation closes during angiography capture.", severity: "High", status: "Converted", workOrderId: "WO-4033" },
    { id: "TK-3303", deviceId: "AST-1005", reportedBy: "Optometrist — J. Wu", createdAt: ago(20), issue: "Autorefractor joystick drifts and will not stay centered.", severity: "Medium", status: "Converted", workOrderId: "WO-4036" },
    { id: "TK-3304", deviceId: "AST-1002", reportedBy: "Photographer — S. Iqbal", createdAt: ago(28), issue: "Dark band appears on nasal images approximately twice per session.", severity: "Medium", status: "Converted", workOrderId: "WO-4041" },
    { id: "TK-3305", deviceId: "AST-1013", reportedBy: "Glaucoma nurse — M. Chen", createdAt: ago(34), issue: "Tonometer readings seem 2–3 mmHg higher than Goldmann.", severity: "Medium", status: "Triaged" },
    { id: "TK-3306", deviceId: "AST-1011", reportedBy: "OR coordinator — T. Walsh", createdAt: ago(44), issue: "Microscope illumination dimming at high magnification.", severity: "High", status: "Closed", workOrderId: "WO-4039" },
    { id: "TK-3307", deviceId: "AST-1003", reportedBy: "Dr. H. Osei", createdAt: ago(3), issue: "Slit lamp bulb flickers intermittently at high setting.", severity: "Low", status: "New" }
  ],

  compliance: [
    { id: "DOC-101", name: "ISO 13485:2016 Quality Management System", category: "Regulatory", standard: "ISO 13485", owner: "Sofia Alvarez", expiry: d(220), status: "Valid", version: "Rev 4.2" },
    { id: "DOC-102", name: "FDA Establishment Registration — Medical Device Reporting", category: "Regulatory", standard: "21 CFR Part 803", owner: "Sofia Alvarez", expiry: d(48), status: "Expiring", version: "2026" },
    { id: "DOC-103", name: "EU MDR Technical Documentation — Class IIa", category: "Regulatory", standard: "EU MDR 2017/745", owner: "Sofia Alvarez", expiry: d(310), status: "Valid", version: "Rev 2.1" },
    { id: "DOC-104", name: "IEC 60601-1 Electrical Safety Test Records", category: "Certificate", standard: "IEC 60601-1", owner: "Omar Farouk", expiry: d(12), status: "Expiring", version: "2026-Q4" },
    { id: "DOC-105", name: "Laser Safety Program & LSO Designation", category: "Policy", standard: "ANSI Z136.1", owner: "Priya Nair", expiry: d(90), status: "Valid", version: "Rev 1.6" },
    { id: "DOC-106", name: "CAPA-2026-014 — Recurring OCT reference arm drift", category: "CAPA", standard: "ISO 13485 §8.5.2", owner: "Layla Haddad", expiry: null, status: "Open", linkedDeviceId: "AST-1001", version: "Open" },
    { id: "DOC-107", name: "CAPA-2026-009 — Autorefractor joystick supplier trend", category: "CAPA", standard: "ISO 13485 §8.5.2", owner: "Priya Nair", expiry: null, status: "Closed", linkedDeviceId: "AST-1005", version: "Closed" },
    { id: "DOC-108", name: "Field Safety Notice — Tonometer probe lot 26-08", category: "Recall", standard: "FDA Safety Communication", owner: "Sofia Alvarez", expiry: null, status: "Open", linkedDeviceId: "AST-1013", version: "FSN-2026-08" },
    { id: "DOC-109", name: "Infection Prevention — Device Contact Surfaces", category: "Policy", standard: "CDC / Joint Commission", owner: "Sofia Alvarez", expiry: d(180), status: "Valid", version: "Rev 3.0" },
    { id: "DOC-110", name: "Technician Training Matrix — Ophthalmic Systems", category: "Training", standard: "ISO 13485 §6.2", owner: "Layla Haddad", expiry: d(30), status: "Expiring", version: "2026" },
    { id: "DOC-111", name: "Preventive Maintenance Procedure — Lasers", category: "Policy", standard: "Internal SOP-114", owner: "Marcus Reed", expiry: d(365), status: "Valid", version: "Rev 2.3" },
    { id: "DOC-112", name: "Vendor Qualification — Precision Cal Labs", category: "Certificate", standard: "ISO/IEC 17025", owner: "Sofia Alvarez", expiry: d(-20), status: "Expired", version: "2025" }
  ],

  audit: [
    { id: "AU-9001", at: ago(1), actor: "Omar Farouk", action: "Completed work order", target: "WO-4042", detail: "Tonometer probe calibration verification signed off", type: "complete" },
    { id: "AU-9002", at: ago(2), actor: "Priya Nair", action: "Updated work order", target: "WO-4045", detail: "Checklist item completed: Clean bowl and trial lens set", type: "update" },
    { id: "AU-9003", at: ago(4), actor: "Layla Haddad", action: "Approved purchase", target: "PR-7781", detail: "YAG Q-switch module — $6,200", type: "approve" },
    { id: "AU-9004", at: ago(6), actor: "Marcus Reed", action: "Added downtime", target: "AST-1009", detail: "6.5 hours downtime recorded for excimer fault", type: "update" },
    { id: "AU-9005", at: ago(9), actor: "System", action: "SLA escalation", target: "WO-4046", detail: "Critical work order exceeded 4-hour response target", type: "update" },
    { id: "AU-9006", at: ago(12), actor: "Sofia Alvarez", action: "Linked recall notice", target: "AST-1013", detail: "Field safety notice FSN-2026-08 linked to device", type: "update" },
    { id: "AU-9007", at: ago(18), actor: "Priya Nair", action: "Created work order", target: "WO-4040", detail: "Femtosecond laser alignment inspection", type: "create" },
    { id: "AU-9008", at: ago(24), actor: "Layla Haddad", action: "Exported report", target: "PM Compliance — November", detail: "CSV export of monthly PM compliance", type: "export" },
    { id: "AU-9009", at: ago(30), actor: "Omar Farouk", action: "Updated asset", target: "AST-1005", detail: "Status changed to Operational with workaround note", type: "update" },
    { id: "AU-9010", at: ago(36), actor: "Sofia Alvarez", action: "Uploaded certificate", target: "DOC-104", detail: "IEC 60601-1 test records for Q4", type: "create" },
    { id: "AU-9011", at: ago(48), actor: "Marcus Reed", action: "Completed work order", target: "WO-4039", detail: "Microscope LED module replacement signed by OR", type: "complete" },
    { id: "AU-9012", at: ago(54), actor: "Layla Haddad", action: "Changed permission", target: "TM-05", detail: "Viewer upgraded to Manager role", type: "update" },
    { id: "AU-9013", at: ago(60), actor: "System", action: "Low stock alert", target: "PT-1007", detail: "Tonometer probe tips below minimum (6 / 8)", type: "update" },
    { id: "AU-9014", at: ago(72), actor: "Daniel Kim", action: "Added service note", target: "AST-1009", detail: "OEM diagnostic uploaded; gas module inspection pending", type: "create" }
  ],

  notifications: [
    { id: "NT-801", title: "Critical work order SLA breached", detail: "WO-4046 Excimer fault has been open 9h against a 4h SLA.", at: ago(1), type: "critical", read: false, href: "/work-orders/WO-4046" },
    { id: "NT-802", title: "PM overdue on HFA3 840", detail: "Annual PM for AST-1007 is 7 days overdue.", at: ago(3), type: "warning", read: false, href: "/preventive" },
    { id: "NT-803", title: "Low stock: tonometer probes", detail: "6 boxes remaining, minimum is 8. Reorder point reached.", at: ago(5), type: "warning", read: false, href: "/inventory" },
    { id: "NT-804", title: "Service contract expiring", detail: "Alcon Surgical Laser Service Agreement ends in 28 days.", at: ago(20), type: "info", read: true, href: "/vendors" },
    { id: "NT-805", title: "Calibration certificate expiring", detail: "IEC 60601-1 electrical safety records expire in 12 days.", at: ago(26), type: "info", read: true, href: "/compliance" },
    { id: "NT-806", title: "Work order completed", detail: "WO-4042 Tonometer calibration passed all test points.", at: ago(6), type: "success", read: true, href: "/work-orders/WO-4042" }
  ],

  settings: {
    theme: "light",
    activeSite: "all",
    compact: false,
    organization: "Meridian Eye Institute",
    contactName: "Layla Haddad",
    contactEmail: "layla.haddad@meridianeye.example",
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
    currency: "USD"
  }
};
