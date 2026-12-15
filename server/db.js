import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import { assessSupplier } from "./risk.js";
import { DOCUMENT_TABLE_SQL } from "./documentService.js";

const db = new Database(process.env.DB_PATH || "server/supplyguard.db");
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','manager'))
);
CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, contactName TEXT, email TEXT,
  phone TEXT, registrationNumber TEXT, category TEXT, location TEXT,
  gstSubmitted INTEGER DEFAULT 0, licenceSubmitted INTEGER DEFAULT 0, certificationsSubmitted INTEGER DEFAULT 0,
  deliveryScore INTEGER DEFAULT 80, qualityComplaints INTEGER DEFAULT 0,
  financialStability TEXT DEFAULT 'Moderate', complianceStatus TEXT DEFAULT 'Under review',
  status TEXT DEFAULT 'Pending', createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, supplierId INTEGER, action TEXT, note TEXT,
  actor TEXT, createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(supplierId) REFERENCES suppliers(id)
);
CREATE TABLE IF NOT EXISTS supplier_evaluations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  supplierId INTEGER NOT NULL,
  evaluationDate TEXT NOT NULL,
  overallScore INTEGER NOT NULL,
  riskLevel TEXT NOT NULL,
  confidence REAL NOT NULL,
  categoryScoresJson TEXT NOT NULL,
  aiRecommendation TEXT NOT NULL,
  finalDecision TEXT NOT NULL,
  positiveFindingsJson TEXT NOT NULL,
  negativeFindingsJson TEXT NOT NULL,
  missingDocumentsJson TEXT NOT NULL,
  missingInformationJson TEXT NOT NULL,
  conflictingInfoJson TEXT NOT NULL,
  evidenceReferencesJson TEXT NOT NULL,
  recommendedActionsJson TEXT NOT NULL,
  fraudIndicatorsJson TEXT NOT NULL,
  decisionReason TEXT NOT NULL,
  aiSummary TEXT NOT NULL,
  aiSource TEXT NOT NULL,
  aiModel TEXT,
  isOverride INTEGER DEFAULT 0,
  overrideReason TEXT DEFAULT '',
  actor TEXT DEFAULT 'System',
  triggerType TEXT DEFAULT 'initial',
  policyVersion TEXT NOT NULL,
  evidenceHash TEXT NOT NULL,
  FOREIGN KEY(supplierId) REFERENCES suppliers(id)
);
CREATE INDEX IF NOT EXISTS idx_supplier_evaluations_supplier ON supplier_evaluations(supplierId, id DESC);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  supplierId INTEGER,
  supplierName TEXT,
  type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  isRead INTEGER DEFAULT 0,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(supplierId) REFERENCES suppliers(id)
);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(id DESC);
CREATE TABLE IF NOT EXISTS document_extractions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  supplierId INTEGER NOT NULL,
  documentId TEXT,
  docType TEXT NOT NULL,
  detectedDocType TEXT,
  extractedText TEXT,
  extractedRegistration TEXT,
  extractedExpiryDate TEXT,
  isExpired INTEGER DEFAULT 0,
  inconsistenciesJson TEXT DEFAULT '[]',
  verificationState TEXT DEFAULT 'unverified',
  processedAt TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(supplierId) REFERENCES suppliers(id)
);
CREATE INDEX IF NOT EXISTS idx_doc_extractions_supplier ON document_extractions(supplierId, docType);
`);
db.exec(DOCUMENT_TABLE_SQL);

const EXTENDED_SUPPLIER_COLUMNS = [
  ["annualRevenue", "TEXT DEFAULT 'Stable'"],
  ["debtLevel", "TEXT DEFAULT 'Moderate'"],
  ["creditRating", "TEXT DEFAULT 'BBB'"],
  ["bankruptcyIndicator", "INTEGER DEFAULT 0"],
  ["legalDisputes", "INTEGER DEFAULT 0"],
  ["sanctionsMatch", "INTEGER DEFAULT 0"],
  ["sanctionsVerified", "INTEGER DEFAULT 0"],
  ["verifiedComplianceViolation", "INTEGER DEFAULT 0"],
  ["unverifiedAllegations", "TEXT DEFAULT ''"],
  ["productionCapacity", "TEXT DEFAULT 'Adequate'"],
  ["manufacturingCapability", "TEXT DEFAULT 'Standard'"],
  ["infrastructureRating", "TEXT DEFAULT 'Standard'"],
  ["workforceAvailability", "TEXT DEFAULT 'Adequate'"],
  ["defectRate", "REAL DEFAULT 1.0"],
  ["qualityCertifications", "TEXT DEFAULT ''"],
  ["qmsVerified", "INTEGER DEFAULT 0"],
  ["dataProtectionPractices", "TEXT DEFAULT 'Standard'"],
  ["securityCertifications", "TEXT DEFAULT 'None'"],
  ["previousDataBreaches", "INTEGER DEFAULT 0"],
  ["cyberRiskIndicator", "TEXT DEFAULT 'Low'"],
  ["environmentalCompliance", "TEXT DEFAULT 'Compliant'"],
  ["sustainabilityCertifications", "TEXT DEFAULT ''"],
  ["ethicalLaborPractices", "TEXT DEFAULT 'Self-reported'"],
  ["esgScore", "INTEGER DEFAULT 72"],
  ["yearsInOperation", "INTEGER DEFAULT 6"],
  ["verifiedCustomerReviews", "REAL DEFAULT 4.1"],
  ["contractPerformance", "TEXT DEFAULT 'Meets'"],
  ["certExpiryDate", "TEXT DEFAULT ''"],
  ["licenceExpiryDate", "TEXT DEFAULT ''"],
  ["conflictingInfoNotes", "TEXT DEFAULT ''"],
  ["mandatoryDocsVerified", "INTEGER DEFAULT 0"],
  ["isSimulated", "INTEGER DEFAULT 1"],
  ["decisionStatus", "TEXT DEFAULT 'PENDING EVALUATION'"],
  ["overallScore", "INTEGER"],
  ["lastEvaluatedAt", "TEXT"],
];

const existingCols = new Set(db.prepare("PRAGMA table_info(suppliers)").all().map((c) => c.name));
for (const [colName, colDef] of EXTENDED_SUPPLIER_COLUMNS) {
  if (!existingCols.has(colName)) {
    db.exec(`ALTER TABLE suppliers ADD COLUMN ${colName} ${colDef}`);
  }
}

const userCount = db.prepare("SELECT COUNT(*) n FROM users").get().n;
if (!userCount) {
  const hash = bcrypt.hashSync("demo1234", 10);
  const addUser = db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)");
  addUser.run("Priya Sharma", "admin@supplyguard.demo", hash, "admin");
  addUser.run("Arjun Mehta", "manager@supplyguard.demo", hash, "manager");
}
const supplierCount = db.prepare("SELECT COUNT(*) n FROM suppliers").get().n;
if (!supplierCount) {
  const rows = [
    {
      base: ["Apex Auto Components","Ravi Kumar","ravi@apex.example","+91 98765 10001","GST-29AAACA1001A1Z5","Precision parts","Bengaluru, Karnataka",1,1,1,96,0,"Good","Compliant","Approved"],
      ext: { annualRevenue: "Growing", debtLevel: "Low", creditRating: "AA", productionCapacity: "High", manufacturingCapability: "ISO-certified CNC", infrastructureRating: "Modern", workforceAvailability: "Adequate", defectRate: 0.4, qualityCertifications: "ISO 9001, IATF 16949", qmsVerified: 1, dataProtectionPractices: "Strong", securityCertifications: "ISO 27001", previousDataBreaches: 0, cyberRiskIndicator: "Low", environmentalCompliance: "Compliant", sustainabilityCertifications: "ISO 14001", ethicalLaborPractices: "Verified", esgScore: 86, yearsInOperation: 14, verifiedCustomerReviews: 4.8, contractPerformance: "Exceeds", certExpiryDate: "2028-06-30", licenceExpiryDate: "2028-12-31", mandatoryDocsVerified: 1, isSimulated: 1 },
    },
    {
      base: ["Nova Electronics","Meera Rao","meera@nova.example","+91 98765 10002","GST-27AABCN2002B1Z6","Electronic components","Pune, Maharashtra",1,0,1,72,3,"Moderate","Under review","Pending"],
      ext: { annualRevenue: "Unknown", debtLevel: "Unknown", creditRating: "Unrated", productionCapacity: "Adequate", defectRate: 2.8, qualityCertifications: "ISO 9001 (unverified)", qmsVerified: 0, dataProtectionPractices: "Basic", securityCertifications: "None", previousDataBreaches: 1, cyberRiskIndicator: "Medium", environmentalCompliance: "Partial", ethicalLaborPractices: "Self-reported", esgScore: 62, yearsInOperation: 5, verifiedCustomerReviews: 3.6, contractPerformance: "Meets", conflictingInfoNotes: "Missing audited financial statements; submitted ISO certificate number conflicts with registry record.", mandatoryDocsVerified: 0, isSimulated: 1 },
    },
    {
      base: ["Orion Metals","Sanjay Patel","sanjay@orion.example","+91 98765 10003","GST-24AAACO3003C1Z7","Raw materials","Ahmedabad, Gujarat",0,0,0,58,4,"Poor","Non-compliant","Pending"],
      ext: { annualRevenue: "Declining", debtLevel: "High", creditRating: "B", bankruptcyIndicator: 0, legalDisputes: 2, sanctionsMatch: 0, sanctionsVerified: 0, verifiedComplianceViolation: 1, productionCapacity: "Constrained", infrastructureRating: "Aging", workforceAvailability: "Tight", defectRate: 5.2, qmsVerified: 0, dataProtectionPractices: "None", securityCertifications: "None", previousDataBreaches: 1, cyberRiskIndicator: "High", environmentalCompliance: "Non-compliant", ethicalLaborPractices: "Flagged", esgScore: 34, yearsInOperation: 4, verifiedCustomerReviews: 2.5, contractPerformance: "Below", mandatoryDocsVerified: 0, isSimulated: 1 },
    },
    {
      base: ["Vertex Plastics","Neha Singh","neha@vertex.example","+91 98765 10004","GST-06AABCV4004D1Z8","Polymer components","Gurugram, Haryana",1,1,1,88,1,"Good","Compliant","Approved"],
      ext: { annualRevenue: "Stable", debtLevel: "Low", creditRating: "A", productionCapacity: "High", infrastructureRating: "Modern", defectRate: 0.9, qualityCertifications: "ISO 9001", qmsVerified: 1, dataProtectionPractices: "Strong", securityCertifications: "SOC 2", environmentalCompliance: "Compliant", ethicalLaborPractices: "Verified", esgScore: 82, yearsInOperation: 10, verifiedCustomerReviews: 4.5, contractPerformance: "Meets", certExpiryDate: "2028-03-31", licenceExpiryDate: "2028-09-30", mandatoryDocsVerified: 1, isSimulated: 1 },
    },
    {
      base: ["Zenith Fasteners","Imran Khan","imran@zenith.example","+91 98765 10005","GST-33AAACZ5005E1Z9","Fasteners","Chennai, Tamil Nadu",1,1,0,82,2,"Moderate","Compliant","Pending"],
      ext: { annualRevenue: "Stable", debtLevel: "Moderate", creditRating: "BBB", productionCapacity: "Adequate", defectRate: 1.8, qualityCertifications: "", qmsVerified: 0, dataProtectionPractices: "Standard", securityCertifications: "None", environmentalCompliance: "Compliant", ethicalLaborPractices: "Self-reported", esgScore: 70, yearsInOperation: 7, verifiedCustomerReviews: 3.9, contractPerformance: "Meets", mandatoryDocsVerified: 0, isSimulated: 1 },
    },
  ];
  const ins = db.prepare(`INSERT INTO suppliers(name,contactName,email,phone,registrationNumber,category,location,gstSubmitted,licenceSubmitted,certificationsSubmitted,deliveryScore,qualityComplaints,financialStability,complianceStatus,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insDecision = db.prepare("INSERT INTO decisions(supplierId,action,note,actor) VALUES(?,?,?,?)");
  const tx = db.transaction(() => {
    for (const row of rows) {
      const info = ins.run(...row.base);
      const keys = Object.keys(row.ext);
      const sets = keys.map((k) => `${k}=@${k}`).join(",");
      db.prepare(`UPDATE suppliers SET ${sets} WHERE id=@id`).run({ ...row.ext, id: info.lastInsertRowid });
      if (row.base[14] === "Approved") {
        insDecision.run(info.lastInsertRowid, "Approved", "Initial seeded baseline approval.", "Priya Sharma");
      }
    }
  });
  tx();
}
export { db };
export function enrich(s) {
  const assessment = assessSupplier(s);
  return {
    ...s,
    gstSubmitted: !!s.gstSubmitted,
    licenceSubmitted: !!s.licenceSubmitted,
    certificationsSubmitted: !!s.certificationsSubmitted,
    bankruptcyIndicator: !!s.bankruptcyIndicator,
    sanctionsMatch: !!s.sanctionsMatch,
    sanctionsVerified: !!s.sanctionsVerified,
    verifiedComplianceViolation: !!s.verifiedComplianceViolation,
    qmsVerified: !!s.qmsVerified,
    mandatoryDocsVerified: !!s.mandatoryDocsVerified,
    isSimulated: s.isSimulated !== 0,
    ...assessment,
  };
}
