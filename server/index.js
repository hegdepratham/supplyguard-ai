import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import { db, enrich } from "./db.js";
import { assessSupplier } from "./risk.js";
import { generateRiskExplanation } from "./aiService.js";
import { createDecisionService } from "./decisionService.js";
import { isDateExpired } from "./documentProcessor.js";
import {
  createSqliteDocumentStore,
  createDocumentService,
  createMulterUploadMiddleware,
  mapErrorToHttpResponse,
} from "./documentService.js";

const app = express();
const PORT = process.env.PORT || 4000;
const SECRET = process.env.JWT_SECRET || "local-demo-secret-change-before-deployment";
app.use(cors());
app.use(express.json());

function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try { req.user = jwt.verify(token, SECRET); next(); }
  catch { res.status(401).json({ error: "Please sign in again." }); }
}
function managerOrAdmin(req, res, next) {
  if (!["manager", "admin"].includes(req.user.role)) return res.status(403).json({ error: "Not authorized." });
  next();
}
function requireSupplierExists(req, res, next) {
  const s = db.prepare("SELECT id FROM suppliers WHERE id=?").get(req.params.id);
  if (!s) return res.status(404).json({ error: "Supplier not found." });
  next();
}

const uploadsDir = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.resolve("uploads");
const documentStore = createSqliteDocumentStore(db);
const documentService = createDocumentService({
  store: documentStore,
  storageDir: uploadsDir,
  logger: (event, meta) => console.info(`[${event}]`, meta),
});
const decisionService = createDecisionService({
  documentService,
  storageDir: uploadsDir,
});
const uploadSingleDocument = createMulterUploadMiddleware(multer);
const allSuppliers = () => db.prepare("SELECT * FROM suppliers ORDER BY id DESC").all().map(enrich);

const VALID_FINANCIAL = new Set(["Good", "Moderate", "Poor"]);
const VALID_COMPLIANCE = new Set(["Compliant", "Under review", "Non-compliant"]);
const VALID_REVENUE = new Set(["Growing", "Stable", "Volatile", "Declining", "Unknown"]);
const VALID_DEBT = new Set(["Low", "Moderate", "High", "Critical", "Unknown"]);
const VALID_CAPACITY = new Set(["High", "Adequate", "Constrained", "Insufficient"]);
const VALID_INFRA = new Set(["Modern", "Standard", "Aging"]);
const VALID_WORKFORCE = new Set(["Adequate", "Tight", "Shortage"]);
const VALID_DATA_PROTECTION = new Set(["Strong", "Standard", "Basic", "None"]);
const VALID_CYBER_RISK = new Set(["Low", "Medium", "High"]);
const VALID_ENV_COMPLIANCE = new Set(["Compliant", "Partial", "Non-compliant", "Unknown"]);
const VALID_LABOR = new Set(["Verified", "Self-reported", "Flagged"]);
const VALID_CONTRACT_PERF = new Set(["Exceeds", "Meets", "Below"]);
const VALID_CREDIT_RATINGS = new Set(["AAA", "AA", "A", "BBB", "BB", "B", "CCC", "Unrated"]);
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseOptionalIsoDate(raw, label) {
  if (typeof raw === "object") return { error: `${label} must be a YYYY-MM-DD date string.` };
  const val = String(raw || "").trim();
  if (!val) return { value: "" };
  if (!ISO_DATE_PATTERN.test(val) || Number.isNaN(new Date(`${val}T00:00:00Z`).getTime())) {
    return { error: `${label} must be a valid YYYY-MM-DD date.` };
  }
  return { value: val };
}

function parsePositiveIntId(raw) {
  if (typeof raw === "boolean" || typeof raw === "object" || raw === null || raw === undefined) return null;
  if (typeof raw === "string" && !raw.trim()) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function sanitizePolicyOverride(rawPolicy, userRole) {
  if (rawPolicy === undefined || rawPolicy === null) return { policy: {} };
  if (typeof rawPolicy !== "object" || Array.isArray(rawPolicy)) {
    return { error: "Policy must be a JSON object." };
  }
  const keys = Object.keys(rawPolicy);
  if (keys.length === 0) return { policy: {} };
  if (userRole !== "admin") {
    return { error: "Only administrators can customize evaluation policy thresholds.", statusCode: 403 };
  }
  if (
    rawPolicy.rejectOnVerifiedSanctions === false ||
    rawPolicy.rejectOnVerifiedComplianceViolation === false ||
    rawPolicy.requireMandatoryDocsVerifiedWhenUploaded === false
  ) {
    return { error: "Mandatory compliance guardrails cannot be disabled via policy override.", statusCode: 400 };
  }
  const clean = {};
  if (rawPolicy.approveMinScore !== undefined) {
    const n = Number(rawPolicy.approveMinScore);
    if (!Number.isFinite(n) || n < 70 || n > 100) {
      return { error: "approveMinScore must be between 70 and 100.", statusCode: 400 };
    }
    clean.approveMinScore = n;
  }
  if (rawPolicy.reviewMinScore !== undefined) {
    const n = Number(rawPolicy.reviewMinScore);
    const maxReview = clean.approveMinScore ?? 80;
    if (!Number.isFinite(n) || n < 0 || n >= maxReview) {
      return { error: `reviewMinScore must be between 0 and ${maxReview - 1}.`, statusCode: 400 };
    }
    clean.reviewMinScore = n;
  }
  return { policy: clean };
}

function parseBooleanFlag(value, label) {
  if (typeof value === "boolean") return { value: +value };
  if (typeof value === "number" && (value === 0 || value === 1)) return { value };
  if (typeof value === "string") {
    const norm = value.trim().toLowerCase();
    if (norm === "true" || norm === "1") return { value: 1 };
    if (norm === "false" || norm === "0") return { value: 0 };
  }
  return { error: `${label} must be a boolean.` };
}

function parseOptionalText(value, label) {
  if (typeof value === "object") return { error: `${label} must be text.` };
  return { value: String(value) };
}

/** Validate and normalize supplier input for create and partial update routes. */
function normalizeSupplierInput(body, existing = null) {
  const s = body || {};
  const pick = (key, fallback = "") => (s[key] !== undefined && s[key] !== null ? s[key] : existing?.[key] ?? fallback);

  for (const reqKey of ["name", "category", "registrationNumber"]) {
    if (typeof pick(reqKey) === "object") return { error: `${reqKey} must be text.` };
  }
  const name = String(pick("name")).trim();
  const category = String(pick("category")).trim();
  const registrationNumber = String(pick("registrationNumber")).trim();
  if (!name || !category || !registrationNumber) {
    return { error: "Supplier name, category and registration number are required." };
  }

  const textFields = {};
  for (const key of ["contactName", "email", "phone", "location"]) {
    const parsed = parseOptionalText(pick(key), key);
    if (parsed.error) return { error: parsed.error };
    textFields[key] = parsed.value;
  }

  const docFlags = {};
  for (const [key, label] of [
    ["gstSubmitted", "GST submitted"],
    ["licenceSubmitted", "Licence submitted"],
    ["certificationsSubmitted", "Certifications submitted"],
  ]) {
    const rawFlag = s[key] !== undefined ? s[key] : existing ? Boolean(existing[key]) : false;
    const parsedFlag = parseBooleanFlag(rawFlag, label);
    if (parsedFlag.error) return { error: parsedFlag.error };
    docFlags[key] = parsedFlag.value;
  }

  const rawDelivery = s.deliveryScore !== undefined ? s.deliveryScore : existing ? existing.deliveryScore : 80;
  if (rawDelivery === null || typeof rawDelivery === "boolean" || String(rawDelivery).trim() === "") {
    return { error: "Delivery score must be a number between 0 and 100." };
  }
  const deliveryScore = Number(rawDelivery);
  if (!Number.isFinite(deliveryScore) || deliveryScore < 0 || deliveryScore > 100) {
    return { error: "Delivery score must be a number between 0 and 100." };
  }

  const rawComplaints = s.qualityComplaints !== undefined ? s.qualityComplaints : existing ? existing.qualityComplaints : 0;
  if (rawComplaints === null || typeof rawComplaints === "boolean" || String(rawComplaints).trim() === "") {
    return { error: "Quality complaints must be a non-negative integer." };
  }
  const qualityComplaints = Number(rawComplaints);
  if (!Number.isInteger(qualityComplaints) || qualityComplaints < 0) {
    return { error: "Quality complaints must be a non-negative integer." };
  }

  const financialStability = String(pick("financialStability", "Moderate"));
  if (!VALID_FINANCIAL.has(financialStability)) {
    return { error: "Financial stability must be Good, Moderate, or Poor." };
  }

  const complianceStatus = String(pick("complianceStatus", "Under review"));
  if (!VALID_COMPLIANCE.has(complianceStatus)) {
    return { error: "Compliance status must be Compliant, Under review, or Non-compliant." };
  }

  const annualRevenue = String(pick("annualRevenue", "Stable"));
  if (!VALID_REVENUE.has(annualRevenue)) {
    return { error: "Annual revenue must be Growing, Stable, Volatile, Declining, or Unknown." };
  }
  const debtLevel = String(pick("debtLevel", "Moderate"));
  if (!VALID_DEBT.has(debtLevel)) {
    return { error: "Debt level must be Low, Moderate, High, Critical, or Unknown." };
  }
  const creditRating = String(pick("creditRating", "BBB"));
  if (typeof pick("creditRating", "BBB") === "object" || !VALID_CREDIT_RATINGS.has(creditRating)) {
    return { error: "Credit rating must be AAA, AA, A, BBB, BB, B, CCC, or Unrated." };
  }
  const productionCapacity = String(pick("productionCapacity", "Adequate"));
  if (!VALID_CAPACITY.has(productionCapacity)) {
    return { error: "Production capacity must be High, Adequate, Constrained, or Insufficient." };
  }
  const parsedMfg = parseOptionalText(pick("manufacturingCapability", "Standard"), "manufacturingCapability");
  if (parsedMfg.error) return { error: parsedMfg.error };
  const manufacturingCapability = parsedMfg.value.slice(0, 120);
  const infrastructureRating = String(pick("infrastructureRating", "Standard"));
  if (!VALID_INFRA.has(infrastructureRating)) {
    return { error: "Infrastructure rating must be Modern, Standard, or Aging." };
  }
  const workforceAvailability = String(pick("workforceAvailability", "Adequate"));
  if (!VALID_WORKFORCE.has(workforceAvailability)) {
    return { error: "Workforce availability must be Adequate, Tight, or Shortage." };
  }
  const dataProtectionPractices = String(pick("dataProtectionPractices", "Standard"));
  if (!VALID_DATA_PROTECTION.has(dataProtectionPractices)) {
    return { error: "Data protection practices must be Strong, Standard, Basic, or None." };
  }
  const parsedSec = parseOptionalText(pick("securityCertifications", "None"), "securityCertifications");
  if (parsedSec.error) return { error: parsedSec.error };
  const securityCertifications = parsedSec.value.slice(0, 120);
  const cyberRiskIndicator = String(pick("cyberRiskIndicator", "Low"));
  if (!VALID_CYBER_RISK.has(cyberRiskIndicator)) {
    return { error: "Cybersecurity risk indicator must be Low, Medium, or High." };
  }
  const environmentalCompliance = String(pick("environmentalCompliance", "Compliant"));
  if (!VALID_ENV_COMPLIANCE.has(environmentalCompliance)) {
    return { error: "Environmental compliance must be Compliant, Partial, Non-compliant, or Unknown." };
  }
  const parsedSust = parseOptionalText(pick("sustainabilityCertifications", ""), "sustainabilityCertifications");
  if (parsedSust.error) return { error: parsedSust.error };
  const sustainabilityCertifications = parsedSust.value.slice(0, 120);
  const ethicalLaborPractices = String(pick("ethicalLaborPractices", "Self-reported"));
  if (!VALID_LABOR.has(ethicalLaborPractices)) {
    return { error: "Ethical labor practices must be Verified, Self-reported, or Flagged." };
  }
  const contractPerformance = String(pick("contractPerformance", "Meets"));
  if (!VALID_CONTRACT_PERF.has(contractPerformance)) {
    return { error: "Contract performance must be Exceeds, Meets, or Below." };
  }

  const parsedQualCert = parseOptionalText(pick("qualityCertifications", ""), "qualityCertifications");
  if (parsedQualCert.error) return { error: parsedQualCert.error };
  const parsedUnverified = parseOptionalText(pick("unverifiedAllegations", ""), "unverifiedAllegations");
  if (parsedUnverified.error) return { error: parsedUnverified.error };
  const parsedConflicts = parseOptionalText(pick("conflictingInfoNotes", ""), "conflictingInfoNotes");
  if (parsedConflicts.error) return { error: parsedConflicts.error };
  const parsedCertExp = parseOptionalIsoDate(pick("certExpiryDate", ""), "certExpiryDate");
  if (parsedCertExp.error) return { error: parsedCertExp.error };
  const parsedLicExp = parseOptionalIsoDate(pick("licenceExpiryDate", ""), "licenceExpiryDate");
  if (parsedLicExp.error) return { error: parsedLicExp.error };

  const extFlags = {};
  for (const [key, label] of [
    ["bankruptcyIndicator", "Bankruptcy indicator"],
    ["sanctionsMatch", "Sanctions match"],
    ["sanctionsVerified", "Sanctions verified"],
    ["verifiedComplianceViolation", "Verified compliance violation"],
    ["qmsVerified", "QMS verified"],
    ["mandatoryDocsVerified", "Mandatory docs verified"],
  ]) {
    const rawFlag = s[key] !== undefined ? s[key] : existing ? Boolean(existing[key]) : false;
    const parsedFlag = parseBooleanFlag(rawFlag, label);
    if (parsedFlag.error) return { error: parsedFlag.error };
    extFlags[key] = parsedFlag.value;
  }

  const defectRate = Number(pick("defectRate", 1.0));
  if (!Number.isFinite(defectRate) || defectRate < 0 || defectRate > 100) {
    return { error: "Defect rate must be a percentage between 0 and 100." };
  }
  const legalDisputes = Number(pick("legalDisputes", 0));
  if (!Number.isInteger(legalDisputes) || legalDisputes < 0) {
    return { error: "Legal disputes must be a non-negative integer." };
  }
  const previousDataBreaches = Number(pick("previousDataBreaches", 0));
  if (!Number.isInteger(previousDataBreaches) || previousDataBreaches < 0) {
    return { error: "Previous data breaches must be a non-negative integer." };
  }
  const esgScore = Number(pick("esgScore", 72));
  if (!Number.isFinite(esgScore) || esgScore < 0 || esgScore > 100) {
    return { error: "ESG score must be between 0 and 100." };
  }
  const yearsInOperation = Number(pick("yearsInOperation", 6));
  if (!Number.isFinite(yearsInOperation) || yearsInOperation < 0) {
    return { error: "Years in operation must be non-negative." };
  }
  const verifiedCustomerReviews = Number(pick("verifiedCustomerReviews", 4.1));
  if (!Number.isFinite(verifiedCustomerReviews) || verifiedCustomerReviews < 0 || verifiedCustomerReviews > 5) {
    return { error: "Verified customer reviews must be between 0 and 5." };
  }

  return {
    data: {
      name,
      ...textFields,
      registrationNumber,
      category,
      ...docFlags,
      ...extFlags,
      deliveryScore,
      qualityComplaints,
      financialStability,
      complianceStatus,
      annualRevenue,
      debtLevel,
      creditRating,
      legalDisputes,
      unverifiedAllegations: parsedUnverified.value.slice(0, 500),
      productionCapacity,
      manufacturingCapability,
      infrastructureRating,
      workforceAvailability,
      defectRate,
      qualityCertifications: parsedQualCert.value.slice(0, 160),
      dataProtectionPractices,
      securityCertifications,
      previousDataBreaches,
      cyberRiskIndicator,
      environmentalCompliance,
      sustainabilityCertifications,
      ethicalLaborPractices,
      esgScore,
      yearsInOperation,
      verifiedCustomerReviews,
      contractPerformance,
      certExpiryDate: parsedCertExp.value,
      licenceExpiryDate: parsedLicExp.value,
      conflictingInfoNotes: parsedConflicts.value.slice(0, 500),
    }
  };
}

app.get("/api/health", (_, res) => res.json({ ok: true }));
app.post("/api/login", (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.prepare("SELECT * FROM users WHERE LOWER(email) = ?").get(normalizedEmail);
  if (!user || !bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: "Invalid email or password." });
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, SECRET, { expiresIn: "8h" });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});
app.get("/api/me", auth, (req, res) => res.json({ user: req.user }));
app.get("/api/suppliers", auth, (req, res) => {
  let rows = allSuppliers();
  const q = typeof req.query.q === "string" ? req.query.q : "";
  const category = typeof req.query.category === "string" ? req.query.category : "";
  const risk = typeof req.query.risk === "string" ? req.query.risk : "";
  const status = typeof req.query.status === "string" ? req.query.status : "";
  if (q) rows = rows.filter(s => [s.name,s.registrationNumber,s.location,s.contactName].some(v => String(v || "").toLowerCase().includes(q.toLowerCase())));
  if (category && category !== "All categories") rows = rows.filter(s => s.category === category);
  if (risk && risk !== "All risks") rows = rows.filter(s => s.risk === risk);
  if (status && status !== "All statuses") rows = rows.filter(s => s.status === status);
  res.json(rows);
});
app.get("/api/suppliers/decisions", auth, (req, res) => {
  const decision = typeof req.query.decision === "string" ? req.query.decision : "";
  const risk = typeof req.query.risk === "string" ? req.query.risk : "";
  const q = typeof req.query.q === "string" ? req.query.q : "";
  res.json(decisionService.getSupplierDecisionsList({ decision, risk, q }));
});
app.post("/api/suppliers/evaluate", auth, managerOrAdmin, async (req, res, next) => {
  try {
    const supplierId = parsePositiveIntId(req.body?.supplierId);
    if (!supplierId) return res.status(400).json({ error: "supplierId must be a positive integer." });
    const policyCheck = sanitizePolicyOverride(req.body?.policy, req.user.role);
    if (policyCheck.error) return res.status(policyCheck.statusCode || 400).json({ error: policyCheck.error });
    const result = await decisionService.evaluateAndPersistSupplier({
      supplierId,
      actor: req.user?.name || "Automated Engine",
      triggerType: typeof req.body?.triggerType === "string" ? req.body.triggerType : "manual_evaluation",
      policy: policyCheck.policy,
      force: Boolean(req.body?.force),
      updateSupplierStatus: req.body?.updateSupplierStatus !== false,
    });
    res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
});
app.get("/api/suppliers/:id", auth, (req, res) => {
  const s = db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id);
  if (!s) return res.status(404).json({ error: "Supplier not found." });
  res.json(enrich(s));
});
app.post("/api/suppliers", auth, managerOrAdmin, async (req, res, next) => {
  try {
    const { error, data } = normalizeSupplierInput(req.body);
    if (error) return res.status(400).json({ error });
    const cols = Object.keys(data);
    const placeholders = cols.map((k) => `@${k}`).join(",");
    const stmt = db.prepare(`INSERT INTO suppliers(${cols.join(",")},status) VALUES(${placeholders},'Pending')`);
    const result = stmt.run(data);
    await decisionService.evaluateAndPersistSupplier({
      supplierId: result.lastInsertRowid,
      actor: req.user?.name || "Automated Engine",
      triggerType: "initial",
      force: true,
      updateSupplierStatus: false,
    });
    res.status(201).json(enrich(db.prepare("SELECT * FROM suppliers WHERE id=?").get(result.lastInsertRowid)));
  } catch (err) {
    next(err);
  }
});
app.patch("/api/suppliers/:id", auth, managerOrAdmin, async (req, res, next) => {
  try {
    const existing = db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id);
    if (!existing) return res.status(404).json({ error: "Supplier not found." });
    const { error, data } = normalizeSupplierInput(req.body, existing);
    if (error) return res.status(400).json({ error });
    const fields = Object.keys(data).map(k => `${k}=@${k}`).join(",");
    const nextAssessment = assessSupplier(data);
    const revokeApproval = existing.status === "Approved" && nextAssessment.risk === "High";
    db.transaction(() => {
      db.prepare(`UPDATE suppliers SET ${fields} WHERE id=@id`).run({ ...data, id: req.params.id });
      if (revokeApproval) {
        db.prepare("UPDATE suppliers SET status='Pending' WHERE id=?").run(req.params.id);
        db.prepare("INSERT INTO decisions(supplierId,action,note,actor) VALUES(?,?,?,?)").run(
          req.params.id,
          "Pending",
          "Approval revoked automatically because updated assessment is High risk.",
          req.user.name
        );
      }
    })();
    await decisionService.evaluateAndPersistSupplier({
      supplierId: req.params.id,
      actor: req.user?.name || "Automated Engine",
      triggerType: typeof req.body?.triggerType === "string" ? req.body.triggerType : "profile_update",
      force: true,
      updateSupplierStatus: true,
      recordLegacyDecision: false,
    });
    res.json(enrich(db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id)));
  } catch (err) {
    next(err);
  }
});
app.post("/api/suppliers/:id/decision", auth, managerOrAdmin, (req, res) => {
  const { action, note = "" } = req.body || {};
  if (!["Approved","Rejected","Documents requested"].includes(action)) return res.status(400).json({ error: "Invalid decision." });
  if (note !== null && typeof note !== "string") return res.status(400).json({ error: "Decision note must be text." });
  const s = db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id);
  if (!s) return res.status(404).json({ error: "Supplier not found." });
  if (action === "Approved") {
    if (enrich(s).risk === "High") {
      return res.status(400).json({ error: "High-risk suppliers cannot be approved in this demo. Resolve the risk flags first." });
    }
    if (s.sanctionsMatch || s.verifiedComplianceViolation || isDateExpired(s.certExpiryDate) || isDateExpired(s.licenceExpiryDate)) {
      return res.status(400).json({ error: "Compliance/sanctions/expiry flags prevent standard approval. Use Administrator override with a documented reason." });
    }
  }
  db.transaction(() => {
    db.prepare("UPDATE suppliers SET status=? WHERE id=?").run(action, req.params.id);
    db.prepare("INSERT INTO decisions(supplierId,action,note,actor) VALUES(?,?,?,?)").run(req.params.id, action, note || "", req.user.name);
  })();
  res.json(enrich(db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id)));
});
app.get("/api/suppliers/:id/decisions", auth, (req, res) => {
  const s = db.prepare("SELECT id FROM suppliers WHERE id=?").get(req.params.id);
  if (!s) return res.status(404).json({ error: "Supplier not found." });
  res.json(db.prepare("SELECT * FROM decisions WHERE supplierId=? ORDER BY id DESC").all(req.params.id));
});
app.get("/api/suppliers/:id/evaluation", auth, async (req, res, next) => {
  try {
    const detail = await decisionService.getSupplierEvaluationDetail(req.params.id);
    if (!detail) return res.status(404).json({ error: "Supplier not found." });
    res.json(detail);
  } catch (err) {
    next(err);
  }
});
app.post("/api/suppliers/:id/approve", auth, managerOrAdmin, async (req, res, next) => {
  try {
    const result = await decisionService.applyManualDecision({
      supplierId: req.params.id,
      targetDecision: "APPROVED",
      actor: req.user.name,
      actorRole: req.user.role,
      reason: req.body?.reason ?? req.body?.note ?? "",
      comment: req.body?.comment ?? "",
    });
    res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
});
app.post("/api/suppliers/:id/reject", auth, managerOrAdmin, async (req, res, next) => {
  try {
    const result = await decisionService.applyManualDecision({
      supplierId: req.params.id,
      targetDecision: "REJECTED",
      actor: req.user.name,
      actorRole: req.user.role,
      reason: req.body?.reason ?? req.body?.note ?? "",
      comment: req.body?.comment ?? "",
    });
    res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
});
app.post("/api/suppliers/:id/request-review", auth, managerOrAdmin, async (req, res, next) => {
  try {
    const result = await decisionService.applyManualDecision({
      supplierId: req.params.id,
      targetDecision: "NEEDS MANUAL REVIEW",
      actor: req.user.name,
      actorRole: req.user.role,
      reason: req.body?.reason ?? req.body?.note ?? "",
      comment: req.body?.comment ?? "",
    });
    res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
});
app.post("/api/suppliers/:id/re-evaluate", auth, managerOrAdmin, async (req, res, next) => {
  try {
    const policyCheck = sanitizePolicyOverride(req.body?.policy, req.user.role);
    if (policyCheck.error) return res.status(policyCheck.statusCode || 400).json({ error: policyCheck.error });
    const result = await decisionService.evaluateAndPersistSupplier({
      supplierId: req.params.id,
      actor: req.user.name,
      triggerType: typeof req.body?.triggerType === "string" ? req.body.triggerType : "admin_re_evaluation",
      policy: policyCheck.policy,
      force: true,
      updateSupplierStatus: true,
    });
    res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
});
app.get("/api/suppliers/:id/audit-history", auth, (req, res) => {
  const history = decisionService.getSupplierAuditHistory(req.params.id);
  if (!history) return res.status(404).json({ error: "Supplier not found." });
  res.json(history);
});
app.get("/api/analytics/supplier-decisions", auth, (_, res) => {
  res.json(decisionService.getDecisionAnalytics());
});
app.get("/api/notifications", auth, (_, res) => {
  res.json(decisionService.getNotifications());
});
app.patch("/api/notifications/:id/read", auth, (req, res, next) => {
  try {
    res.json(decisionService.markNotificationRead(req.params.id));
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
});
app.post("/api/notifications/read-all", auth, (_, res) => {
  res.json(decisionService.markAllNotificationsRead());
});
app.post("/api/demo/decision-scenarios", auth, managerOrAdmin, async (req, res, next) => {
  try {
    const results = await decisionService.seedAndEvaluateDemoScenarios(req.user.name);
    res.json({ ok: true, count: results.length, results });
  } catch (err) {
    next(err);
  }
});
app.post("/api/suppliers/:id/ai-explanation", auth, async (req, res, next) => {
  try {
    const s = db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id);
    if (!s) return res.status(404).json({ error: "Supplier not found." });
    const assessment = enrich(s);
    const result = await generateRiskExplanation(s, assessment);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
app.get("/api/suppliers/:id/documents", auth, requireSupplierExists, async (req, res) => {
  try {
    const documents = await documentService.getSupplierDocuments(req.params.id);
    res.json(documents);
  } catch (err) {
    const mapped = mapErrorToHttpResponse(err);
    res.status(mapped.statusCode).json(mapped.body);
  }
});
app.post("/api/suppliers/:id/documents", auth, managerOrAdmin, requireSupplierExists, (req, res) => {
  uploadSingleDocument(req, res, async (uploadErr) => {
    if (uploadErr) {
      const mapped = mapErrorToHttpResponse(uploadErr);
      return res.status(mapped.statusCode).json(mapped.body);
    }
    try {
      const uploadedDoc = await documentService.uploadDocument({
        supplierId: req.params.id,
        docType: req.body?.docType ?? req.body?.documentType,
        file: req.file,
        uploadedBy: req.user?.name || req.user?.email || req.user?.id || null,
        replace: req.body?.replace,
      });
      await decisionService.processAndStoreDocumentExtraction({
        supplierId: req.params.id,
        document: uploadedDoc,
        buffer: req.file?.buffer || null,
      });
      await decisionService.evaluateAndPersistSupplier({
        supplierId: req.params.id,
        actor: req.user?.name || "Automated Engine",
        triggerType: "document_upload",
        force: true,
        updateSupplierStatus: true,
        recordLegacyDecision: false,
      });
      return res.status(201).json(uploadedDoc);
    } catch (err) {
      const mapped = mapErrorToHttpResponse(err);
      return res.status(mapped.statusCode).json(mapped.body);
    }
  });
});
app.get("/api/suppliers/:id/documents/:documentId/download", auth, requireSupplierExists, async (req, res) => {
  try {
    const { document, createReadStream } = await documentService.getAuthorizedDocumentDownload({
      supplierId: req.params.id,
      documentId: req.params.documentId,
    });
    res.setHeader("Content-Type", document.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(document.originalName)}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    createReadStream().pipe(res);
  } catch (err) {
    const mapped = mapErrorToHttpResponse(err);
    res.status(mapped.statusCode).json(mapped.body);
  }
});
app.patch("/api/suppliers/:id/documents/:documentId/status", auth, managerOrAdmin, requireSupplierExists, async (req, res) => {
  try {
    const updated = await documentService.updateDocumentStatus({
      supplierId: req.params.id,
      documentId: req.params.documentId,
      status: req.body?.status,
    });
    await decisionService.processAndStoreDocumentExtraction({
      supplierId: req.params.id,
      document: updated,
    });
    await decisionService.evaluateAndPersistSupplier({
      supplierId: req.params.id,
      actor: req.user?.name || "Automated Engine",
      triggerType: "document_verification",
      force: true,
      updateSupplierStatus: true,
      recordLegacyDecision: false,
    });
    res.json(updated);
  } catch (err) {
    const mapped = mapErrorToHttpResponse(err);
    res.status(mapped.statusCode).json(mapped.body);
  }
});
app.get("/api/dashboard", auth, (_, res) => {
  const rows = allSuppliers();
  res.json({ total:rows.length, approved:rows.filter(s=>s.status==="Approved").length,
    pending:rows.filter(s=>s.status==="Pending" || s.status==="Documents requested").length,
    highRisk:rows.filter(s=>s.risk==="High").length,
    riskCounts:{ Low:rows.filter(s=>s.risk==="Low").length, Medium:rows.filter(s=>s.risk==="Medium").length, High:rows.filter(s=>s.risk==="High").length } });
});
app.use("/api", (_, res) => res.status(404).json({ error: "API route not found." }));
const distDir = path.resolve("dist");
if (fs.existsSync(path.join(distDir, "index.html"))) {
  app.use(express.static(distDir));
  app.get("*", (_, res) => res.sendFile(path.join(distDir, "index.html")));
}
app.use((err, _, res, next) => {
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON payload." });
  if (err) return res.status(500).json({ error: "Internal server error." });
  next();
});
app.listen(PORT, "0.0.0.0", () => {
  console.log(`SupplyGuard API running on port ${PORT}`);
});