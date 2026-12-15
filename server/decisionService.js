import { db, enrich } from "./db.js";
import { evaluateSupplier, DEFAULT_POLICY } from "./decisionEngine.js";
import { generateSupplierDecisionIntelligence } from "./aiService.js";
import { processUploadedDocument, readStoredDocumentBufferSafe } from "./documentProcessor.js";

function parseJsonSafe(str, fallback) {
  if (!str || typeof str !== "string") return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function formatEvaluationRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    supplierId: row.supplierId,
    evaluation_date: row.evaluationDate,
    overall_score: row.overallScore,
    risk_level: row.riskLevel,
    confidence: row.confidence,
    category_scores: parseJsonSafe(row.categoryScoresJson, {}),
    ai_recommendation: row.aiRecommendation,
    decision: row.finalDecision,
    final_decision: row.finalDecision,
    positive_findings: parseJsonSafe(row.positiveFindingsJson, []),
    negative_findings: parseJsonSafe(row.negativeFindingsJson, []),
    missing_documents: parseJsonSafe(row.missingDocumentsJson, []),
    missing_information: parseJsonSafe(row.missingInformationJson, []),
    conflicting_information: parseJsonSafe(row.conflictingInfoJson, []),
    evidence_references: parseJsonSafe(row.evidenceReferencesJson, []),
    recommended_actions: parseJsonSafe(row.recommendedActionsJson, []),
    fraud_indicators: parseJsonSafe(row.fraudIndicatorsJson, []),
    decision_reason: row.decisionReason,
    ai_summary: row.aiSummary,
    source: row.aiSource,
    model: row.aiModel,
    is_override: Boolean(row.isOverride),
    override_reason: row.overrideReason || "",
    actor: row.actor || "System",
    trigger_type: row.triggerType || "initial",
    policy_version: row.policyVersion,
    evidence_hash: row.evidenceHash,
  };
}

function formatExtractionRow(row) {
  return {
    id: row.id,
    supplierId: row.supplierId,
    documentId: row.documentId,
    docType: row.docType,
    detectedDocType: row.detectedDocType,
    extractedText: row.extractedText,
    extractedRegistration: row.extractedRegistration,
    extractedExpiryDate: row.extractedExpiryDate,
    isExpired: Boolean(row.isExpired),
    inconsistencies: parseJsonSafe(row.inconsistenciesJson, []),
    verificationState: row.verificationState,
    processedAt: row.processedAt,
  };
}

export function createDecisionService({ documentService, storageDir }) {
  const supplierLocks = new Map();

  async function withSupplierLock(supplierId, task) {
    const key = String(supplierId);
    const prev = supplierLocks.get(key) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    const chained = prev.then(() => current);
    supplierLocks.set(key, chained);
    await prev;
    try {
      return await task();
    } finally {
      release();
      if (supplierLocks.get(key) === chained) {
        supplierLocks.delete(key);
      }
    }
  }

  function insertNotification({ supplierId = null, supplierName = "", type, severity = "info", title, message }) {
    db.prepare(
      `INSERT INTO notifications(supplierId, supplierName, type, severity, title, message, isRead, createdAt)
       VALUES(?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(supplierId, supplierName, type, severity, title, message, new Date().toISOString());
  }

  function emitEvaluationNotifications(supplier, evaluation) {
    const name = supplier.name;
    if (evaluation.decision === "APPROVED") {
      insertNotification({
        supplierId: supplier.id,
        supplierName: name,
        type: "SUPPLIER_APPROVED",
        severity: "success",
        title: `Supplier Approved: ${name}`,
        message: `${name} passed all mandatory checks (${evaluation.overall_score}/100) and was approved.`,
      });
    } else if (evaluation.decision === "REJECTED") {
      insertNotification({
        supplierId: supplier.id,
        supplierName: name,
        type: "SUPPLIER_REJECTED",
        severity: "critical",
        title: `Supplier Rejected: ${name}`,
        message: evaluation.decision_reason,
      });
    } else {
      insertNotification({
        supplierId: supplier.id,
        supplierName: name,
        type: "MANUAL_REVIEW_REQUIRED",
        severity: "warning",
        title: `Manual Review Required: ${name}`,
        message: evaluation.decision_reason,
      });
    }

    if (evaluation.missing_documents?.length > 0) {
      insertNotification({
        supplierId: supplier.id,
        supplierName: name,
        type: "DOCUMENT_MISSING",
        severity: "warning",
        title: `Missing Documents: ${name}`,
        message: `Missing mandatory documents: ${evaluation.missing_documents.join(", ")}.`,
      });
    }
    if (evaluation.flags?.hasExpiredCertification) {
      insertNotification({
        supplierId: supplier.id,
        supplierName: name,
        type: "CERTIFICATION_EXPIRED",
        severity: "critical",
        title: `Certification / Licence Expired: ${name}`,
        message: "An expired certification or licence was detected during evaluation.",
      });
    }
    if (evaluation.risk_level === "HIGH") {
      insertNotification({
        supplierId: supplier.id,
        supplierName: name,
        type: "HIGH_RISK_FINDING",
        severity: "critical",
        title: `High-Risk Finding: ${name}`,
        message: evaluation.negative_findings?.[0] || evaluation.decision_reason,
      });
    }
  }

  function getExtractionsForSupplier(supplierId) {
    const rows = db
      .prepare("SELECT * FROM document_extractions WHERE supplierId=? ORDER BY id DESC")
      .all(supplierId);
    return rows.map(formatExtractionRow);
  }

  async function processAndStoreDocumentExtraction({ supplierId, document, buffer = null }) {
    const supplier = db.prepare("SELECT * FROM suppliers WHERE id=?").get(supplierId);
    if (!supplier) return null;

    let fileBuffer = buffer;
    if (!fileBuffer && document?.id) {
      const docRow = db.prepare("SELECT stored_filename FROM supplier_documents WHERE id=?").get(document.id);
      if (docRow?.stored_filename) {
        fileBuffer = readStoredDocumentBufferSafe(storageDir, docRow.stored_filename);
      }
    }

    const extracted = processUploadedDocument({
      supplier,
      docType: document.docType,
      originalName: document.originalName || "",
      mimeType: document.mimeType || "",
      buffer: fileBuffer,
      status: document.status || "Uploaded",
    });

    const now = new Date().toISOString();
    const existing = db
      .prepare("SELECT id FROM document_extractions WHERE supplierId=? AND docType=?")
      .get(supplierId, document.docType);

    if (existing) {
      db.prepare(
        `UPDATE document_extractions
         SET documentId=?, detectedDocType=?, extractedText=?, extractedRegistration=?,
             extractedExpiryDate=?, isExpired=?, inconsistenciesJson=?, verificationState=?, processedAt=?
         WHERE id=?`
      ).run(
        document.id || null,
        extracted.detectedDocType,
        extracted.extractedText,
        extracted.extractedRegistration,
        extracted.extractedExpiryDate,
        extracted.isExpired ? 1 : 0,
        JSON.stringify(extracted.inconsistencies),
        extracted.verificationState,
        now,
        existing.id
      );
    } else {
      db.prepare(
        `INSERT INTO document_extractions(
          supplierId, documentId, docType, detectedDocType, extractedText,
          extractedRegistration, extractedExpiryDate, isExpired, inconsistenciesJson, verificationState, processedAt
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?)`
      ).run(
        supplierId,
        document.id || null,
        document.docType,
        extracted.detectedDocType,
        extracted.extractedText,
        extracted.extractedRegistration,
        extracted.extractedExpiryDate,
        extracted.isExpired ? 1 : 0,
        JSON.stringify(extracted.inconsistencies),
        extracted.verificationState,
        now
      );
    }

    return extracted;
  }

  function mapDecisionToLegacyStatus(decision) {
    if (decision === "APPROVED") return "Approved";
    if (decision === "REJECTED") return "Rejected";
    return "Pending";
  }

  async function evaluateAndPersistSupplier({
    supplierId,
    actor = "Automated Engine",
    triggerType = "manual_evaluation",
    policy = {},
    force = false,
    updateSupplierStatus = true,
    recordLegacyDecision = true,
    geminiOptions = {},
  }) {
    return withSupplierLock(supplierId, async () => {
      const supplier = db.prepare("SELECT * FROM suppliers WHERE id=?").get(supplierId);
      if (!supplier) {
        const err = new Error("Supplier not found.");
        err.statusCode = 404;
        throw err;
      }

      const documents = await documentService.getSupplierDocuments(String(supplierId));
      const extractions = getExtractionsForSupplier(supplierId);
      const deterministic = evaluateSupplier(supplier, { documents, extractions, policy });

      const latestRow = db
        .prepare("SELECT * FROM supplier_evaluations WHERE supplierId=? ORDER BY id DESC LIMIT 1")
        .get(supplierId);

      if (!force && latestRow && latestRow.evidenceHash === deterministic.evidence_hash) {
        return {
          deduplicated: true,
          evaluation: formatEvaluationRow(latestRow),
          supplier: enrich(supplier),
          documents,
          extractions,
        };
      }

      const aiResult = await generateSupplierDecisionIntelligence(
        supplier,
        deterministic,
        extractions,
        geminiOptions
      );

      const now = new Date().toISOString();
      const nextLegacyStatus = mapDecisionToLegacyStatus(deterministic.decision);

      let insertedId;
      db.transaction(() => {
        const info = db
          .prepare(
            `INSERT INTO supplier_evaluations(
              supplierId, evaluationDate, overallScore, riskLevel, confidence,
              categoryScoresJson, aiRecommendation, finalDecision,
              positiveFindingsJson, negativeFindingsJson, missingDocumentsJson,
              missingInformationJson, conflictingInfoJson, evidenceReferencesJson,
              recommendedActionsJson, fraudIndicatorsJson, decisionReason,
              aiSummary, aiSource, aiModel, isOverride, overrideReason,
              actor, triggerType, policyVersion, evidenceHash
            ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
          )
          .run(
            supplierId,
            now,
            deterministic.overall_score,
            deterministic.risk_level,
            deterministic.confidence,
            JSON.stringify(deterministic.category_scores),
            deterministic.decision,
            deterministic.decision,
            JSON.stringify(aiResult.positive_findings),
            JSON.stringify(aiResult.negative_findings),
            JSON.stringify(deterministic.missing_documents),
            JSON.stringify(deterministic.missing_information || []),
            JSON.stringify(deterministic.conflicting_information || []),
            JSON.stringify(deterministic.evidence_references || []),
            JSON.stringify(aiResult.recommended_actions),
            JSON.stringify(aiResult.fraud_indicators || []),
            aiResult.decision_reason,
            aiResult.ai_summary,
            aiResult.source,
            aiResult.model,
            0,
            "",
            actor,
            triggerType,
            deterministic.policy_version,
            deterministic.evidence_hash
          );
        insertedId = info.lastInsertRowid;

        if (updateSupplierStatus) {
          db.prepare(
            `UPDATE suppliers
             SET decisionStatus=?, overallScore=?, lastEvaluatedAt=?, status=?
             WHERE id=?`
          ).run(deterministic.decision, deterministic.overall_score, now, nextLegacyStatus, supplierId);

          if (recordLegacyDecision) {
            db.prepare("INSERT INTO decisions(supplierId,action,note,actor) VALUES(?,?,?,?)").run(
              supplierId,
              nextLegacyStatus === "Pending" ? "Documents requested" : nextLegacyStatus,
              `Automated evaluation (${deterministic.decision}, ${deterministic.overall_score}/100): ${deterministic.decision_reason}`,
              actor
            );
          }
        } else {
          db.prepare(
            `UPDATE suppliers SET decisionStatus=?, overallScore=?, lastEvaluatedAt=? WHERE id=?`
          ).run(deterministic.decision, deterministic.overall_score, now, supplierId);
        }

        emitEvaluationNotifications(supplier, {
          ...deterministic,
          negative_findings: aiResult.negative_findings,
        });
      })();

      const savedRow = db.prepare("SELECT * FROM supplier_evaluations WHERE id=?").get(insertedId);
      const updatedSupplier = db.prepare("SELECT * FROM suppliers WHERE id=?").get(supplierId);

      return {
        deduplicated: false,
        evaluation: formatEvaluationRow(savedRow),
        supplier: enrich(updatedSupplier),
        documents,
        extractions,
      };
    });
  }

  async function applyManualDecision({
    supplierId,
    targetDecision,
    actor,
    actorRole,
    reason = "",
    comment = "",
    geminiOptions = {},
  }) {
    const validDecisions = new Set(["APPROVED", "REJECTED", "NEEDS MANUAL REVIEW"]);
    if (!validDecisions.has(targetDecision)) {
      const err = new Error("Invalid decision target.");
      err.statusCode = 400;
      throw err;
    }
    if (reason !== null && reason !== undefined && typeof reason !== "string") {
      const err = new Error("Decision reason must be text.");
      err.statusCode = 400;
      throw err;
    }
    if (comment !== null && comment !== undefined && typeof comment !== "string") {
      const err = new Error("Decision comment must be text.");
      err.statusCode = 400;
      throw err;
    }

    return withSupplierLock(supplierId, async () => {
      const supplier = db.prepare("SELECT * FROM suppliers WHERE id=?").get(supplierId);
      if (!supplier) {
        const err = new Error("Supplier not found.");
        err.statusCode = 404;
        throw err;
      }

      const documents = await documentService.getSupplierDocuments(String(supplierId));
      const extractions = getExtractionsForSupplier(supplierId);
      const deterministic = evaluateSupplier(supplier, { documents, extractions });

      let latestRow = db
        .prepare("SELECT * FROM supplier_evaluations WHERE supplierId=? ORDER BY id DESC LIMIT 1")
        .get(supplierId);

      if (!latestRow) {
        const aiResult = await generateSupplierDecisionIntelligence(
          supplier,
          deterministic,
          extractions,
          geminiOptions
        );
        const initNow = new Date().toISOString();
        const initInfo = db
          .prepare(
            `INSERT INTO supplier_evaluations(
              supplierId, evaluationDate, overallScore, riskLevel, confidence,
              categoryScoresJson, aiRecommendation, finalDecision,
              positiveFindingsJson, negativeFindingsJson, missingDocumentsJson,
              missingInformationJson, conflictingInfoJson, evidenceReferencesJson,
              recommendedActionsJson, fraudIndicatorsJson, decisionReason,
              aiSummary, aiSource, aiModel, isOverride, overrideReason,
              actor, triggerType, policyVersion, evidenceHash
            ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
          )
          .run(
            supplierId,
            initNow,
            deterministic.overall_score,
            deterministic.risk_level,
            deterministic.confidence,
            JSON.stringify(deterministic.category_scores),
            deterministic.decision,
            deterministic.decision,
            JSON.stringify(aiResult.positive_findings),
            JSON.stringify(aiResult.negative_findings),
            JSON.stringify(deterministic.missing_documents),
            JSON.stringify(deterministic.missing_information || []),
            JSON.stringify(deterministic.conflicting_information || []),
            JSON.stringify(deterministic.evidence_references || []),
            JSON.stringify(aiResult.recommended_actions),
            JSON.stringify(aiResult.fraud_indicators || []),
            aiResult.decision_reason,
            aiResult.ai_summary,
            aiResult.source,
            aiResult.model,
            0,
            "",
            "Automated Engine",
            "initial",
            deterministic.policy_version,
            deterministic.evidence_hash
          );
        latestRow = db.prepare("SELECT * FROM supplier_evaluations WHERE id=?").get(initInfo.lastInsertRowid);
      }

      const aiRecommended = latestRow.aiRecommendation;
      const isOverride = aiRecommended !== targetDecision;
      const trimmedReason = typeof reason === "string" ? reason.trim() : "";
      const trimmedComment = typeof comment === "string" ? comment.trim() : "";

      if (isOverride) {
        if (actorRole !== "admin") {
          const err = new Error("Only authorized administrators can override AI recommendations.");
          err.statusCode = 403;
          throw err;
        }
        if (!trimmedReason) {
          const err = new Error("A written reason is required for every manual override.");
          err.statusCode = 400;
          throw err;
        }
      }

      const now = new Date().toISOString();
      const legacyStatus =
        targetDecision === "APPROVED"
          ? "Approved"
          : targetDecision === "REJECTED"
            ? "Rejected"
            : "Documents requested";

      const combinedNote = [trimmedReason, trimmedComment].filter(Boolean).join(" — ") || latestRow.decisionReason;
      let insertedId;

      db.transaction(() => {
        const info = db
          .prepare(
            `INSERT INTO supplier_evaluations(
              supplierId, evaluationDate, overallScore, riskLevel, confidence,
              categoryScoresJson, aiRecommendation, finalDecision,
              positiveFindingsJson, negativeFindingsJson, missingDocumentsJson,
              missingInformationJson, conflictingInfoJson, evidenceReferencesJson,
              recommendedActionsJson, fraudIndicatorsJson, decisionReason,
              aiSummary, aiSource, aiModel, isOverride, overrideReason,
              actor, triggerType, policyVersion, evidenceHash
            ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
          )
          .run(
            supplierId,
            now,
            latestRow.overallScore,
            latestRow.riskLevel,
            latestRow.confidence,
            latestRow.categoryScoresJson,
            aiRecommended,
            targetDecision,
            latestRow.positiveFindingsJson,
            latestRow.negativeFindingsJson,
            latestRow.missingDocumentsJson,
            latestRow.missingInformationJson,
            latestRow.conflictingInfoJson,
            latestRow.evidenceReferencesJson,
            latestRow.recommendedActionsJson,
            latestRow.fraudIndicatorsJson,
            isOverride ? `Admin override (${aiRecommended} -> ${targetDecision}): ${combinedNote}` : combinedNote,
            latestRow.aiSummary,
            latestRow.aiSource,
            latestRow.aiModel,
            isOverride ? 1 : 0,
            isOverride ? trimmedReason : "",
            actor,
            isOverride ? "admin_override" : "admin_decision",
            latestRow.policyVersion,
            latestRow.evidenceHash
          );
        insertedId = info.lastInsertRowid;

        db.prepare(
          `UPDATE suppliers SET decisionStatus=?, overallScore=?, lastEvaluatedAt=?, status=? WHERE id=?`
        ).run(targetDecision, latestRow.overallScore, now, legacyStatus, supplierId);

        db.prepare("INSERT INTO decisions(supplierId,action,note,actor) VALUES(?,?,?,?)").run(
          supplierId,
          legacyStatus,
          isOverride ? `Override (${aiRecommended} -> ${targetDecision}): ${combinedNote}` : combinedNote,
          actor
        );

        insertNotification({
          supplierId,
          supplierName: supplier.name,
          type:
            targetDecision === "APPROVED"
              ? "SUPPLIER_APPROVED"
              : targetDecision === "REJECTED"
                ? "SUPPLIER_REJECTED"
                : "MANUAL_REVIEW_REQUIRED",
          severity:
            targetDecision === "APPROVED" ? "success" : targetDecision === "REJECTED" ? "critical" : "warning",
          title: `${isOverride ? "Admin Override: " : ""}${supplier.name} → ${targetDecision}`,
          message: combinedNote,
        });
      })();

      const savedRow = db.prepare("SELECT * FROM supplier_evaluations WHERE id=?").get(insertedId);
      const updatedSupplier = db.prepare("SELECT * FROM suppliers WHERE id=?").get(supplierId);

      return {
        evaluation: formatEvaluationRow(savedRow),
        supplier: enrich(updatedSupplier),
      };
    });
  }

  async function getSupplierEvaluationDetail(supplierId) {
    const supplier = db.prepare("SELECT * FROM suppliers WHERE id=?").get(supplierId);
    if (!supplier) return null;

    const documents = await documentService.getSupplierDocuments(String(supplierId));
    const extractions = getExtractionsForSupplier(supplierId);
    const latestRow = db
      .prepare("SELECT * FROM supplier_evaluations WHERE supplierId=? ORDER BY id DESC LIMIT 1")
      .get(supplierId);

    const evaluation = latestRow
      ? formatEvaluationRow(latestRow)
      : {
          ...evaluateSupplier(supplier, { documents, extractions }),
          evaluation_date: null,
          ai_recommendation: null,
          final_decision: null,
          ai_summary: "Evaluation preview computed deterministically. Run live evaluation to persist audit record.",
          fraud_indicators: [],
          source: "rules-preview",
          model: null,
          is_override: false,
          override_reason: "",
          actor: "Preview",
          trigger_type: "preview",
          persisted: false,
        };

    return {
      supplier: enrich(supplier),
      evaluation,
      documents,
      extractions,
    };
  }

  function getSupplierDecisionsList({ decision = "", risk = "", q = "" } = {}) {
    const suppliers = db.prepare("SELECT * FROM suppliers ORDER BY id DESC").all();
    const latestStmt = db.prepare("SELECT * FROM supplier_evaluations WHERE supplierId=? ORDER BY id DESC LIMIT 1");

    let items = suppliers.map((s) => {
      const enriched = enrich(s);
      const latestRow = latestStmt.get(s.id);
      const evaluation = latestRow ? formatEvaluationRow(latestRow) : null;
      return {
        ...enriched,
        evaluation,
        decision: evaluation?.final_decision || s.decisionStatus || "PENDING EVALUATION",
        overall_score: evaluation?.overall_score ?? s.overallScore ?? Math.max(0, 100 - enriched.score),
        risk_level: evaluation?.risk_level || enriched.risk.toUpperCase(),
        lastEvaluatedAt: evaluation?.evaluation_date || s.lastEvaluatedAt || null,
      };
    });

    if (q) {
      const needle = q.toLowerCase();
      items = items.filter((item) =>
        [item.name, item.registrationNumber, item.category, item.location].some((v) =>
          String(v || "").toLowerCase().includes(needle)
        )
      );
    }
    if (decision && decision !== "ALL") {
      items = items.filter((item) => item.decision === decision);
    }
    if (risk && risk !== "ALL") {
      items = items.filter((item) => item.risk_level === risk.toUpperCase());
    }
    return items;
  }

  function getSupplierAuditHistory(supplierId) {
    const supplier = db.prepare("SELECT id, name FROM suppliers WHERE id=?").get(supplierId);
    if (!supplier) return null;

    const evaluations = db
      .prepare("SELECT * FROM supplier_evaluations WHERE supplierId=? ORDER BY id DESC")
      .all(supplierId)
      .map(formatEvaluationRow);

    const legacyDecisions = db
      .prepare("SELECT * FROM decisions WHERE supplierId=? ORDER BY id DESC")
      .all(supplierId);

    const extractions = getExtractionsForSupplier(supplierId);

    return {
      supplierId: supplier.id,
      supplierName: supplier.name,
      evaluations,
      decisions: legacyDecisions,
      extractions,
    };
  }

  function getDecisionAnalytics() {
    const suppliers = db.prepare("SELECT * FROM suppliers ORDER BY id DESC").all();
    const latestStmt = db.prepare("SELECT * FROM supplier_evaluations WHERE supplierId=? ORDER BY id DESC LIMIT 1");

    const evaluated = [];
    for (const s of suppliers) {
      const row = latestStmt.get(s.id);
      if (row) evaluated.push(formatEvaluationRow(row));
    }

    const totalEvaluated = evaluated.length;
    const approvedCount = evaluated.filter((e) => e.final_decision === "APPROVED").length;
    const rejectedCount = evaluated.filter((e) => e.final_decision === "REJECTED").length;
    const manualReviewCount = evaluated.filter((e) => e.final_decision === "NEEDS MANUAL REVIEW").length;
    const autoApprovedCount = evaluated.filter((e) => e.final_decision === "APPROVED" && !e.is_override).length;
    const autoRejectedCount = evaluated.filter((e) => e.final_decision === "REJECTED" && !e.is_override).length;

    const averageScore = totalEvaluated
      ? Math.round(evaluated.reduce((sum, e) => sum + e.overall_score, 0) / totalEvaluated)
      : 0;
    const enrichedAll = suppliers.map(enrich);
    const averageRiskScore = enrichedAll.length
      ? Math.round(enrichedAll.reduce((sum, s) => sum + s.score, 0) / enrichedAll.length)
      : 0;
    const approvalRate = totalEvaluated ? Math.round((approvedCount / totalEvaluated) * 100) : 0;

    const categoryKeys = ["financial", "compliance", "operational", "quality", "cybersecurity", "sustainability", "reputation"];
    const categoryAverages = {};
    for (const key of categoryKeys) {
      categoryAverages[key] = totalEvaluated
        ? Math.round(evaluated.reduce((sum, e) => sum + (e.category_scores?.[key] ?? 0), 0) / totalEvaluated)
        : 0;
    }

    return {
      policyVersion: DEFAULT_POLICY.version,
      totalSuppliers: suppliers.length,
      totalEvaluated,
      approvedCount,
      rejectedCount,
      manualReviewCount,
      autoApprovedCount,
      autoRejectedCount,
      averageScore,
      averageRiskScore,
      approvalRate,
      categoryAverages,
      recentEvaluations: evaluated.slice(0, 8),
    };
  }

  function getNotifications(limit = 30) {
    const items = db.prepare("SELECT * FROM notifications ORDER BY id DESC LIMIT ?").all(limit);
    const unreadCount = db.prepare("SELECT COUNT(*) n FROM notifications WHERE isRead = 0").get().n;
    return { items, unreadCount };
  }

  function markNotificationRead(id) {
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      const err = new Error("Invalid notification ID.");
      err.statusCode = 400;
      throw err;
    }
    const res = db.prepare("UPDATE notifications SET isRead = 1 WHERE id = ?").run(numId);
    if (!res.changes) {
      const err = new Error("Notification not found.");
      err.statusCode = 404;
      throw err;
    }
    return getNotifications();
  }

  function markAllNotificationsRead() {
    db.prepare("UPDATE notifications SET isRead = 1 WHERE isRead = 0").run();
    return getNotifications();
  }

  async function seedAndEvaluateDemoScenarios(actor = "Demo Orchestrator") {
    const demoSpecs = [
      {
        registrationNumber: "DEMO-SIM-APP-001",
        data: {
          name: "Aether Precision Systems (Simulated)",
          contactName: "Kavita Nair",
          email: "kavita@aether-sim.example",
          phone: "+91 98000 11101",
          registrationNumber: "DEMO-SIM-APP-001",
          category: "Precision parts",
          location: "Bengaluru, Karnataka",
          gstSubmitted: 1,
          licenceSubmitted: 1,
          certificationsSubmitted: 1,
          mandatoryDocsVerified: 1,
          deliveryScore: 96,
          qualityComplaints: 0,
          financialStability: "Good",
          complianceStatus: "Compliant",
          annualRevenue: "Growing",
          debtLevel: "Low",
          creditRating: "AA",
          bankruptcyIndicator: 0,
          legalDisputes: 0,
          sanctionsMatch: 0,
          sanctionsVerified: 0,
          verifiedComplianceViolation: 0,
          unverifiedAllegations: "",
          productionCapacity: "High",
          manufacturingCapability: "Automated 5-axis CNC",
          infrastructureRating: "Modern",
          workforceAvailability: "Adequate",
          defectRate: 0.3,
          qualityCertifications: "ISO 9001, IATF 16949",
          qmsVerified: 1,
          dataProtectionPractices: "Strong",
          securityCertifications: "ISO 27001",
          previousDataBreaches: 0,
          cyberRiskIndicator: "Low",
          environmentalCompliance: "Compliant",
          sustainabilityCertifications: "ISO 14001",
          ethicalLaborPractices: "Verified",
          esgScore: 88,
          yearsInOperation: 12,
          verifiedCustomerReviews: 4.8,
          contractPerformance: "Exceeds",
          certExpiryDate: "2028-12-31",
          licenceExpiryDate: "2028-12-31",
          conflictingInfoNotes: "",
          isSimulated: 1,
        },
      },
      {
        registrationNumber: "DEMO-SIM-REJ-002",
        data: {
          name: "Kestrel Alloys & Exports (Simulated)",
          contactName: "Vikram Joshi",
          email: "vikram@kestrel-sim.example",
          phone: "+91 98000 22202",
          registrationNumber: "DEMO-SIM-REJ-002",
          category: "Raw materials",
          location: "Surat, Gujarat",
          gstSubmitted: 1,
          licenceSubmitted: 0,
          certificationsSubmitted: 0,
          mandatoryDocsVerified: 0,
          deliveryScore: 54,
          qualityComplaints: 5,
          financialStability: "Poor",
          complianceStatus: "Non-compliant",
          annualRevenue: "Declining",
          debtLevel: "High",
          creditRating: "CCC",
          bankruptcyIndicator: 0,
          legalDisputes: 3,
          sanctionsMatch: 1,
          sanctionsVerified: 1,
          verifiedComplianceViolation: 1,
          unverifiedAllegations: "",
          productionCapacity: "Constrained",
          manufacturingCapability: "Basic foundry",
          infrastructureRating: "Aging",
          workforceAvailability: "Shortage",
          defectRate: 6.2,
          qualityCertifications: "None",
          qmsVerified: 0,
          dataProtectionPractices: "None",
          securityCertifications: "None",
          previousDataBreaches: 2,
          cyberRiskIndicator: "High",
          environmentalCompliance: "Non-compliant",
          sustainabilityCertifications: "None",
          ethicalLaborPractices: "Flagged",
          esgScore: 28,
          yearsInOperation: 3,
          verifiedCustomerReviews: 2.1,
          contractPerformance: "Below",
          certExpiryDate: "2024-01-15",
          licenceExpiryDate: "",
          conflictingInfoNotes: "",
          isSimulated: 1,
        },
      },
      {
        registrationNumber: "DEMO-SIM-REV-003",
        data: {
          name: "Helios MicroTech Ltd (Simulated)",
          contactName: "Ananya Verma",
          email: "ananya@helios-sim.example",
          phone: "+91 98000 33303",
          registrationNumber: "DEMO-SIM-REV-003",
          category: "Electronic components",
          location: "Hyderabad, Telangana",
          gstSubmitted: 1,
          licenceSubmitted: 1,
          certificationsSubmitted: 1,
          mandatoryDocsVerified: 0,
          deliveryScore: 86,
          qualityComplaints: 1,
          financialStability: "Moderate",
          complianceStatus: "Under review",
          annualRevenue: "Unknown",
          debtLevel: "Unknown",
          creditRating: "Unrated",
          bankruptcyIndicator: 0,
          legalDisputes: 0,
          sanctionsMatch: 0,
          sanctionsVerified: 0,
          verifiedComplianceViolation: 0,
          unverifiedAllegations: "",
          productionCapacity: "Adequate",
          manufacturingCapability: "SMT assembly",
          infrastructureRating: "Standard",
          workforceAvailability: "Adequate",
          defectRate: 1.4,
          qualityCertifications: "ISO 9001 (registry mismatch)",
          qmsVerified: 0,
          dataProtectionPractices: "Standard",
          securityCertifications: "SOC 2",
          previousDataBreaches: 0,
          cyberRiskIndicator: "Low",
          environmentalCompliance: "Compliant",
          sustainabilityCertifications: "",
          ethicalLaborPractices: "Self-reported",
          esgScore: 74,
          yearsInOperation: 8,
          verifiedCustomerReviews: 4.2,
          contractPerformance: "Meets",
          certExpiryDate: "2027-09-30",
          licenceExpiryDate: "2027-11-15",
          conflictingInfoNotes:
            "Missing audited financial statements; declared ISO 9001 certificate ID conflicts with submitted registry metadata.",
          isSimulated: 1,
        },
      },
    ];

    const results = [];
    for (const spec of demoSpecs) {
      const existing = db
        .prepare("SELECT id FROM suppliers WHERE registrationNumber=?")
        .get(spec.registrationNumber);

      let supplierId;
      const cols = Object.keys(spec.data);
      if (existing) {
        supplierId = existing.id;
        const sets = cols.map((c) => `${c}=@${c}`).join(",");
        db.prepare(`UPDATE suppliers SET ${sets} WHERE id=@id`).run({ ...spec.data, id: supplierId });
      } else {
        const placeholders = cols.map((c) => `@${c}`).join(",");
        const info = db
          .prepare(`INSERT INTO suppliers(${cols.join(",")}) VALUES(${placeholders})`)
          .run(spec.data);
        supplierId = info.lastInsertRowid;
      }

      const evaluated = await evaluateAndPersistSupplier({
        supplierId,
        actor,
        triggerType: "demo_seed",
        force: true,
        updateSupplierStatus: true,
      });
      results.push(evaluated);
    }

    return results;
  }

  return {
    processAndStoreDocumentExtraction,
    evaluateAndPersistSupplier,
    applyManualDecision,
    getSupplierEvaluationDetail,
    getSupplierDecisionsList,
    getSupplierAuditHistory,
    getDecisionAnalytics,
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    seedAndEvaluateDemoScenarios,
  };
}
