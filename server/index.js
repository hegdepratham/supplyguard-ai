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

const documentStore = createSqliteDocumentStore(db);
const documentService = createDocumentService({
  store: documentStore,
  storageDir: process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.resolve("uploads"),
  logger: (event, meta) => console.info(`[${event}]`, meta),
});
const uploadSingleDocument = createMulterUploadMiddleware(multer);
const allSuppliers = () => db.prepare("SELECT * FROM suppliers ORDER BY id DESC").all().map(enrich);

const VALID_FINANCIAL = new Set(["Good", "Moderate", "Poor"]);
const VALID_COMPLIANCE = new Set(["Compliant", "Under review", "Non-compliant"]);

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

  return {
    data: {
      name,
      ...textFields,
      registrationNumber,
      category,
      ...docFlags,
      deliveryScore,
      qualityComplaints,
      financialStability,
      complianceStatus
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
app.get("/api/suppliers/:id", auth, (req, res) => {
  const s = db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id);
  if (!s) return res.status(404).json({ error: "Supplier not found." });
  res.json(enrich(s));
});
app.post("/api/suppliers", auth, managerOrAdmin, (req, res) => {
  const { error, data } = normalizeSupplierInput(req.body);
  if (error) return res.status(400).json({ error });
  const stmt = db.prepare(`INSERT INTO suppliers(name,contactName,email,phone,registrationNumber,category,location,gstSubmitted,licenceSubmitted,certificationsSubmitted,deliveryScore,qualityComplaints,financialStability,complianceStatus,status)
    VALUES(@name,@contactName,@email,@phone,@registrationNumber,@category,@location,@gstSubmitted,@licenceSubmitted,@certificationsSubmitted,@deliveryScore,@qualityComplaints,@financialStability,@complianceStatus,'Pending')`);
  const result = stmt.run(data);
  res.status(201).json(enrich(db.prepare("SELECT * FROM suppliers WHERE id=?").get(result.lastInsertRowid)));
});
app.patch("/api/suppliers/:id", auth, managerOrAdmin, (req, res) => {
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
  res.json(enrich(db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id)));
});
app.post("/api/suppliers/:id/decision", auth, managerOrAdmin, (req, res) => {
  const { action, note = "" } = req.body || {};
  if (!["Approved","Rejected","Documents requested"].includes(action)) return res.status(400).json({ error: "Invalid decision." });
  if (note !== null && typeof note !== "string") return res.status(400).json({ error: "Decision note must be text." });
  const s = db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id);
  if (!s) return res.status(404).json({ error: "Supplier not found." });
  if (action === "Approved" && enrich(s).risk === "High") return res.status(400).json({ error: "High-risk suppliers cannot be approved in this demo. Resolve the risk flags first." });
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
app.listen(PORT, () => console.log(`SupplyGuard API running at http://localhost:${PORT}`));
