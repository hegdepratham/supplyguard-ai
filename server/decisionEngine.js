import crypto from "node:crypto";
import { assessSupplier } from "./risk.js";
import { isDateExpired } from "./documentProcessor.js";

export const DEFAULT_POLICY = Object.freeze({
  version: "SG-POLICY-2026.1",
  approveMinScore: 80,
  reviewMinScore: 60,
  rejectOnVerifiedSanctions: true,
  rejectOnVerifiedComplianceViolation: true,
  requireMandatoryDocsVerifiedWhenUploaded: true,
  weights: Object.freeze({
    financial: 0.18,
    compliance: 0.22,
    operational: 0.16,
    quality: 0.16,
    cybersecurity: 0.10,
    sustainability: 0.08,
    reputation: 0.10,
  }),
});

const clampScore = (n) => Math.max(0, Math.min(100, Math.round(n)));

const CREDIT_RATING_SCORES = {
  AAA: 98,
  AA: 94,
  A: 88,
  BBB: 78,
  BB: 65,
  B: 50,
  CCC: 30,
  Unrated: 60,
};

function mergePolicy(policyOverride = {}) {
  const safe = policyOverride && typeof policyOverride === "object" ? policyOverride : {};
  const weights = {
    ...DEFAULT_POLICY.weights,
    ...(safe.weights && typeof safe.weights === "object" ? safe.weights : {}),
  };
  return {
    ...DEFAULT_POLICY,
    ...safe,
    weights,
  };
}

function asBool(val) {
  return val === true || val === 1 || val === "1" || val === "true";
}

function asNumber(val, fallback) {
  if (val === undefined || val === null || val === "" || typeof val === "boolean") return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Compute a deterministic hash of all inputs and policy version to prevent duplicate evaluations
 * and prove reproducibility.
 */
export function computeEvidenceHash(supplier = {}, context = {}) {
  const policy = mergePolicy(context.policy);
  const documents = Array.isArray(context.documents) ? context.documents : [];
  const extractions = Array.isArray(context.extractions) ? context.extractions : [];

  const canonical = {
    policyVersion: policy.version,
    approveMinScore: policy.approveMinScore,
    reviewMinScore: policy.reviewMinScore,
    supplier: {
      id: supplier.id ?? null,
      name: supplier.name ?? "",
      registrationNumber: supplier.registrationNumber ?? "",
      category: supplier.category ?? "",
      gstSubmitted: asBool(supplier.gstSubmitted),
      licenceSubmitted: asBool(supplier.licenceSubmitted),
      certificationsSubmitted: asBool(supplier.certificationsSubmitted),
      mandatoryDocsVerified: asBool(supplier.mandatoryDocsVerified),
      deliveryScore: asNumber(supplier.deliveryScore, 80),
      qualityComplaints: asNumber(supplier.qualityComplaints, 0),
      financialStability: supplier.financialStability ?? "Moderate",
      complianceStatus: supplier.complianceStatus ?? "Under review",
      annualRevenue: supplier.annualRevenue ?? "Stable",
      debtLevel: supplier.debtLevel ?? "Moderate",
      creditRating: supplier.creditRating ?? "BBB",
      bankruptcyIndicator: asBool(supplier.bankruptcyIndicator),
      legalDisputes: asNumber(supplier.legalDisputes, 0),
      sanctionsMatch: asBool(supplier.sanctionsMatch),
      sanctionsVerified: asBool(supplier.sanctionsVerified),
      verifiedComplianceViolation: asBool(supplier.verifiedComplianceViolation),
      unverifiedAllegations: supplier.unverifiedAllegations ?? "",
      productionCapacity: supplier.productionCapacity ?? "Adequate",
      manufacturingCapability: supplier.manufacturingCapability ?? "Standard",
      infrastructureRating: supplier.infrastructureRating ?? "Standard",
      workforceAvailability: supplier.workforceAvailability ?? "Adequate",
      defectRate: asNumber(supplier.defectRate, 1.0),
      qualityCertifications: supplier.qualityCertifications ?? "",
      qmsVerified: asBool(supplier.qmsVerified),
      dataProtectionPractices: supplier.dataProtectionPractices ?? "Standard",
      securityCertifications: supplier.securityCertifications ?? "None",
      previousDataBreaches: asNumber(supplier.previousDataBreaches, 0),
      cyberRiskIndicator: supplier.cyberRiskIndicator ?? "Low",
      environmentalCompliance: supplier.environmentalCompliance ?? "Compliant",
      sustainabilityCertifications: supplier.sustainabilityCertifications ?? "",
      ethicalLaborPractices: supplier.ethicalLaborPractices ?? "Self-reported",
      esgScore: asNumber(supplier.esgScore, 70),
      yearsInOperation: asNumber(supplier.yearsInOperation, 5),
      verifiedCustomerReviews: asNumber(supplier.verifiedCustomerReviews, 4.0),
      contractPerformance: supplier.contractPerformance ?? "Meets",
      certExpiryDate: supplier.certExpiryDate ?? "",
      licenceExpiryDate: supplier.licenceExpiryDate ?? "",
      conflictingInfoNotes: supplier.conflictingInfoNotes ?? "",
    },
    documents: documents
      .map((d) => ({
        docType: d.docType || d.doc_type,
        status: d.status,
        sha256: d.sha256 || null,
        updatedAt: d.updatedAt || d.updated_at || null,
      }))
      .sort((a, b) => String(a.docType).localeCompare(String(b.docType))),
    extractions: extractions
      .map((e) => ({
        docType: e.docType || e.doc_type,
        extractedExpiryDate: e.extractedExpiryDate || e.extracted_expiry_date || null,
        isExpired: Boolean(e.isExpired || e.is_expired),
        inconsistencies: e.inconsistencies || [],
      }))
      .sort((a, b) => String(a.docType).localeCompare(String(b.docType))),
  };

  return crypto.createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

/**
 * Deterministic 7-criteria automated supplier evaluation engine.
 * Enforces mandatory compliance rules, conflict/missing-data protections, and reproducibility.
 */
export function evaluateSupplier(supplier = {}, context = {}) {
  const policy = mergePolicy(context.policy);
  const now = context.now instanceof Date ? context.now : new Date();
  const documents = Array.isArray(context.documents) ? context.documents : [];
  const extractions = Array.isArray(context.extractions) ? context.extractions : [];
  const riskAssessment = assessSupplier(supplier);

  const positiveFindings = [];
  const negativeFindings = [];
  const missingDocuments = [];
  const missingInformation = [];
  const conflictingInformation = [];
  const evidenceReferences = [];
  const recommendedActions = [];

  let hasVerifiedDisqualification = false;
  let hasVerifiedNegative = false;
  let hasMandatoryFailure = false;
  let hasUnverifiedAllegation = false;
  let hasInsufficientEvidence = false;
  let hasExpiredCertification = false;

  // --- A. Financial Stability ---
  const finStability = supplier.financialStability || "Moderate";
  let financialScore = finStability === "Good" ? 88 : finStability === "Moderate" ? 68 : finStability === "Poor" ? 38 : 50;

  const revenue = supplier.annualRevenue || "Stable";
  if (revenue === "Growing") financialScore += 6;
  else if (revenue === "Declining") financialScore -= 14;
  else if (revenue === "Volatile") financialScore -= 8;
  else if (revenue === "Unknown") {
    financialScore -= 6;
    missingInformation.push("Annual revenue stability data is missing.");
    hasInsufficientEvidence = true;
  }

  const debt = supplier.debtLevel || "Moderate";
  if (debt === "Low") financialScore += 6;
  else if (debt === "High") financialScore -= 12;
  else if (debt === "Critical") financialScore -= 22;
  else if (debt === "Unknown") {
    financialScore -= 5;
    missingInformation.push("Debt-to-equity profile has not been provided.");
    hasInsufficientEvidence = true;
  }

  const credit = supplier.creditRating || "Unrated";
  const creditBase = CREDIT_RATING_SCORES[credit] ?? 60;
  if (credit === "Unrated") {
    missingInformation.push("External credit rating is unrated/unavailable.");
    hasInsufficientEvidence = true;
  }
  financialScore = clampScore(financialScore * 0.7 + creditBase * 0.3);

  if (asBool(supplier.bankruptcyIndicator)) {
    financialScore = Math.min(financialScore, 20);
    hasVerifiedNegative = true;
    negativeFindings.push("Bankruptcy or insolvency indicator recorded.");
    evidenceReferences.push({
      source: "supplier_profile.bankruptcyIndicator",
      verification: "self-reported",
      detail: "Insolvency risk indicator flagged.",
    });
  } else if (finStability === "Good" && debt !== "High" && debt !== "Critical") {
    positiveFindings.push(`Strong financial stability (${finStability}, credit rating ${credit}).`);
    evidenceReferences.push({
      source: "supplier_profile.financial",
      verification: "self-reported",
      detail: `Financial stability=${finStability}, revenue=${revenue}, debt=${debt}, credit=${credit}.`,
    });
  } else if (finStability === "Poor") {
    hasVerifiedNegative = true;
    negativeFindings.push("Financial stability is rated poor.");
    evidenceReferences.push({
      source: "supplier_profile.financialStability",
      verification: "self-reported",
      detail: "Financial stability rated Poor.",
    });
  }

  // --- B. Compliance & Legal Verification ---
  const gstFlag = asBool(supplier.gstSubmitted);
  const licenceFlag = asBool(supplier.licenceSubmitted);
  const certFlag = asBool(supplier.certificationsSubmitted);

  const docByType = new Map(documents.map((d) => [d.docType || d.doc_type, d]));
  const hasRealUploads = documents.some((d) => d.status && d.status !== "Missing");

  const docSlots = [
    ["gst_certificate", "GST Registration Certificate", gstFlag],
    ["business_licence", "Business Licence", licenceFlag],
    ["required_certifications", "Required Certifications", certFlag],
  ];

  let complianceScore = 95;
  let verifiedDocCount = 0;

  for (const [slotType, label, flagSubmitted] of docSlots) {
    const docRecord = docByType.get(slotType);
    const docStatus = docRecord?.status || (flagSubmitted ? (asBool(supplier.mandatoryDocsVerified) ? "Verified" : "Self-reported") : "Missing");

    if (!flagSubmitted && (!docRecord || docRecord.status === "Missing")) {
      missingDocuments.push(label);
      hasMandatoryFailure = true;
      hasInsufficientEvidence = true;
      complianceScore -= 22;
      evidenceReferences.push({
        source: `documents.${slotType}`,
        verification: "unverified",
        detail: `${label} has not been submitted.`,
      });
    } else if (hasRealUploads && docRecord && docRecord.status === "Missing" && flagSubmitted) {
      conflictingInformation.push(`Profile marks ${label} as submitted, but no file is uploaded in document storage.`);
      hasMandatoryFailure = true;
      complianceScore -= 18;
      evidenceReferences.push({
        source: `documents.${slotType}`,
        verification: "unverified",
        detail: `Mismatch between profile flag and missing uploaded file for ${label}.`,
      });
    } else if (docRecord && docRecord.status === "Uploaded" && policy.requireMandatoryDocsVerifiedWhenUploaded) {
      missingInformation.push(`${label} is uploaded (${docRecord.originalName || "file"}) but pending admin verification.`);
      hasInsufficientEvidence = true;
      complianceScore -= 8;
      evidenceReferences.push({
        source: `documents.${slotType}`,
        verification: "unverified",
        detail: `${label} uploaded (${docRecord.id || "pending"}) — awaiting manual verification.`,
      });
    } else if (docStatus === "Verified" || (flagSubmitted && !hasRealUploads && asBool(supplier.mandatoryDocsVerified))) {
      verifiedDocCount++;
      evidenceReferences.push({
        source: `documents.${slotType}`,
        verification: "verified",
        detail: `${label} verified.`,
      });
    } else {
      // Flag submitted in demo registration without uploaded file record and without explicit verified flag.
      missingInformation.push(`${label} is self-reported as submitted; authoritative verification file is not yet verified.`);
      hasInsufficientEvidence = true;
      complianceScore -= 8;
      evidenceReferences.push({
        source: `supplier_profile.${slotType}`,
        verification: "self-reported",
        detail: `${label} marked submitted without verified upload evidence.`,
      });
    }
  }

  if (verifiedDocCount === 3) {
    positiveFindings.push("All mandatory registration and certification documents are verified.");
  }

  // Expiry checks from supplier fields and document extractions
  const certExpired = isDateExpired(supplier.certExpiryDate, now);
  const licenceExpired = isDateExpired(supplier.licenceExpiryDate, now);
  if (certExpired) {
    hasExpiredCertification = true;
    hasMandatoryFailure = true;
    negativeFindings.push(`Required certification expired on ${supplier.certExpiryDate}.`);
    evidenceReferences.push({
      source: "supplier_profile.certExpiryDate",
      verification: "verified",
      detail: `Certification expired on ${supplier.certExpiryDate}.`,
    });
    complianceScore -= 25;
  }
  if (licenceExpired) {
    hasExpiredCertification = true;
    hasMandatoryFailure = true;
    negativeFindings.push(`Business licence expired on ${supplier.licenceExpiryDate}.`);
    evidenceReferences.push({
      source: "supplier_profile.licenceExpiryDate",
      verification: "verified",
      detail: `Licence expired on ${supplier.licenceExpiryDate}.`,
    });
    complianceScore -= 25;
  }

  for (const ext of extractions) {
    if (ext.isExpired || ext.is_expired) {
      hasExpiredCertification = true;
      hasMandatoryFailure = true;
      negativeFindings.push(`Uploaded ${ext.docType || ext.doc_type} shows expired date (${ext.extractedExpiryDate || ext.extracted_expiry_date}).`);
      complianceScore -= 20;
    }
    const extInconsistencies = Array.isArray(ext.inconsistencies) ? ext.inconsistencies : [];
    for (const issue of extInconsistencies) {
      conflictingInformation.push(issue);
      complianceScore -= 12;
    }
  }

  if (typeof supplier.conflictingInfoNotes === "string" && supplier.conflictingInfoNotes.trim()) {
    conflictingInformation.push(supplier.conflictingInfoNotes.trim());
    complianceScore -= 12;
  }

  const complianceStatus = supplier.complianceStatus || "Under review";
  const verifiedViolation = asBool(supplier.verifiedComplianceViolation);
  if (complianceStatus === "Non-compliant" || verifiedViolation) {
    complianceScore = Math.min(complianceScore, 20);
    hasMandatoryFailure = true;
    hasVerifiedNegative = true;
    if (verifiedViolation || complianceStatus === "Non-compliant") {
      hasVerifiedDisqualification = policy.rejectOnVerifiedComplianceViolation;
    }
    negativeFindings.push(
      verifiedViolation
        ? "Verified mandatory compliance violation recorded with supporting evidence."
        : "Compliance status is Non-compliant."
    );
    evidenceReferences.push({
      source: "supplier_profile.complianceStatus",
      verification: verifiedViolation ? "verified" : "self-reported",
      detail: `complianceStatus=${complianceStatus}, verifiedComplianceViolation=${verifiedViolation}.`,
    });
  } else if (complianceStatus === "Under review") {
    complianceScore -= 14;
    missingInformation.push("Compliance verification is currently under review.");
    hasInsufficientEvidence = true;
  } else if (complianceStatus === "Compliant" && !certExpired && !licenceExpired && missingDocuments.length === 0) {
    positiveFindings.push("Regulatory compliance status is Compliant.");
  }

  const legalDisputes = asNumber(supplier.legalDisputes, 0);
  if (legalDisputes > 0) {
    complianceScore -= Math.min(25, legalDisputes * 10);
    hasVerifiedNegative = true;
    negativeFindings.push(`${legalDisputes} legal dispute(s) recorded.`);
    if (complianceStatus === "Compliant") {
      conflictingInformation.push("Supplier is marked Compliant despite active legal dispute records.");
    }
  }

  if (asBool(supplier.sanctionsMatch)) {
    if (asBool(supplier.sanctionsVerified)) {
      complianceScore = 0;
      hasMandatoryFailure = true;
      hasVerifiedNegative = true;
      if (policy.rejectOnVerifiedSanctions) hasVerifiedDisqualification = true;
      negativeFindings.push("Verified sanctions / watchlist match detected.");
      evidenceReferences.push({
        source: "supplier_profile.sanctionsMatch",
        verification: "verified",
        detail: "Verified sanctions watchlist hit.",
      });
    } else {
      hasUnverifiedAllegation = true;
      missingInformation.push("Potential sanctions match is unverified; manual compliance screening required.");
      evidenceReferences.push({
        source: "supplier_profile.sanctionsMatch",
        verification: "unverified",
        detail: "Unverified watchlist alert — cannot independently trigger rejection.",
      });
      complianceScore -= 15;
    }
  }

  if (typeof supplier.unverifiedAllegations === "string" && supplier.unverifiedAllegations.trim()) {
    hasUnverifiedAllegation = true;
    missingInformation.push(`Unverified allegation noted (requires manual verification, cannot alone trigger rejection): ${supplier.unverifiedAllegations.trim()}`);
    evidenceReferences.push({
      source: "supplier_profile.unverifiedAllegations",
      verification: "unverified",
      detail: supplier.unverifiedAllegations.trim(),
    });
    complianceScore -= 8;
  }

  complianceScore = clampScore(complianceScore);

  // --- C. Operational Capability ---
  const delivery = asNumber(supplier.deliveryScore, 80);
  let operationalScore = delivery >= 95 ? 95 : delivery >= 90 ? 88 : delivery >= 75 ? 74 : delivery >= 60 ? 58 : 40;
  const capacity = supplier.productionCapacity || "Adequate";
  if (capacity === "High") operationalScore += 5;
  else if (capacity === "Constrained") operationalScore -= 12;
  else if (capacity === "Insufficient") operationalScore -= 25;

  const infra = supplier.infrastructureRating || "Standard";
  if (infra === "Modern") operationalScore += 4;
  else if (infra === "Aging") operationalScore -= 10;

  const workforce = supplier.workforceAvailability || "Adequate";
  if (workforce === "Tight") operationalScore -= 6;
  else if (workforce === "Shortage") operationalScore -= 15;

  operationalScore = clampScore(operationalScore);
  if (delivery >= 90 && capacity !== "Insufficient") {
    positiveFindings.push(`Strong operational delivery performance (${delivery}%) and ${capacity.toLowerCase()} capacity.`);
  } else if (delivery < 75) {
    hasVerifiedNegative = true;
    negativeFindings.push(`Delivery performance is ${delivery}%, significantly below the 90% operational target.`);
  }

  // --- D. Quality Assessment ---
  const complaints = asNumber(supplier.qualityComplaints, 0);
  const defectRate = asNumber(supplier.defectRate, 1.0);
  const qmsVerified = asBool(supplier.qmsVerified);
  let qualityScore = 94 - Math.min(45, complaints * 11) - Math.min(25, defectRate * 5);
  if (!certFlag) qualityScore -= 18;
  if (qmsVerified) qualityScore += 5;
  qualityScore = clampScore(qualityScore);

  if (complaints === 0 && defectRate <= 1.0 && certFlag) {
    positiveFindings.push(
      `Low defect rate (${defectRate}%) with zero recorded quality complaints${supplier.qualityCertifications ? ` (${supplier.qualityCertifications})` : ""}.`
    );
  } else if (complaints >= 3 || defectRate > 3.0) {
    hasVerifiedNegative = true;
    negativeFindings.push(`${complaints} quality complaint(s) and ${defectRate}% defect rate recorded.`);
  }

  // --- E. Cybersecurity Assessment ---
  const dataProtection = supplier.dataProtectionPractices || "Standard";
  const secCerts = supplier.securityCertifications || "None";
  const breaches = asNumber(supplier.previousDataBreaches, 0);
  const cyberRisk = supplier.cyberRiskIndicator || "Low";

  let cyberScore = dataProtection === "Strong" ? 90 : dataProtection === "Standard" ? 76 : dataProtection === "Basic" ? 58 : 35;
  if (secCerts && secCerts !== "None") cyberScore += 8;
  if (breaches > 0) {
    cyberScore -= Math.min(45, breaches * 20);
    hasVerifiedNegative = true;
    negativeFindings.push(`${breaches} previous data breach incident(s) reported.`);
  }
  if (cyberRisk === "High") {
    cyberScore -= 20;
    negativeFindings.push("Cybersecurity risk indicator is rated High.");
  } else if (cyberRisk === "Medium") {
    cyberScore -= 8;
  }
  cyberScore = clampScore(cyberScore);
  if (breaches === 0 && cyberScore >= 80) {
    positiveFindings.push(`Sound cybersecurity posture (${dataProtection} data protection${secCerts !== "None" ? `, ${secCerts}` : ""}).`);
  }

  // --- F. Environmental & Social Responsibility ---
  const envComp = supplier.environmentalCompliance || "Compliant";
  const labor = supplier.ethicalLaborPractices || "Self-reported";
  const esgBase = asNumber(supplier.esgScore, 70);
  let sustainabilityScore = esgBase;
  if (envComp === "Non-compliant") {
    sustainabilityScore = Math.min(sustainabilityScore, 30);
    hasVerifiedNegative = true;
    negativeFindings.push("Environmental compliance is rated Non-compliant.");
  } else if (envComp === "Partial") {
    sustainabilityScore -= 12;
  } else if (envComp === "Unknown") {
    sustainabilityScore -= 8;
    missingInformation.push("Environmental compliance evidence has not been submitted.");
    hasInsufficientEvidence = true;
  }
  if (labor === "Verified") sustainabilityScore += 8;
  else if (labor === "Flagged") {
    sustainabilityScore -= 25;
    hasVerifiedNegative = true;
    negativeFindings.push("Ethical labor practice flag recorded.");
  }
  sustainabilityScore = clampScore(sustainabilityScore);
  if (envComp === "Compliant" && sustainabilityScore >= 75) {
    positiveFindings.push("Environmental and ESG compliance meets baseline standards.");
  }

  // --- G. Reputation & Reliability ---
  const years = asNumber(supplier.yearsInOperation, 5);
  const reviews = asNumber(supplier.verifiedCustomerReviews, 4.0);
  const contractPerf = supplier.contractPerformance || "Meets";
  let reputationScore = 55 + Math.min(18, years * 1.5) + Math.min(20, reviews * 4);
  if (contractPerf === "Exceeds") reputationScore += 8;
  else if (contractPerf === "Below") {
    reputationScore -= 22;
    hasVerifiedNegative = true;
    negativeFindings.push("Previous contract performance is rated Below expectations.");
  }
  reputationScore = clampScore(reputationScore);
  if (reviews >= 4.2 && contractPerf !== "Below") {
    positiveFindings.push(`Consistent track record (${years} yrs, ${reviews}/5 customer rating, ${contractPerf.toLowerCase()} SLA).`);
  }

  const categoryScores = {
    financial: financialScore,
    compliance: complianceScore,
    operational: operationalScore,
    quality: qualityScore,
    cybersecurity: cyberScore,
    sustainability: sustainabilityScore,
    reputation: reputationScore,
  };

  const w = policy.weights;
  const weightSum = Object.values(w).reduce((acc, v) => acc + v, 0) || 1;
  const overallScore = clampScore(
    (categoryScores.financial * w.financial +
      categoryScores.compliance * w.compliance +
      categoryScores.operational * w.operational +
      categoryScores.quality * w.quality +
      categoryScores.cybersecurity * w.cybersecurity +
      categoryScores.sustainability * w.sustainability +
      categoryScores.reputation * w.reputation) /
      weightSum
  );

  // --- Decision Logic (Rules 1-7) ---
  let decision;
  let decisionReason;

  const hasConflict = conflictingInformation.length > 0;
  const hasMissing = missingDocuments.length > 0 || missingInformation.length > 0;

  if (hasVerifiedDisqualification) {
    decision = "REJECTED";
    decisionReason =
      "Rejected due to verified mandatory compliance failure or verified disqualifying sanctions/legal finding.";
    recommendedActions.push("Notify procurement administrator and archive verified disqualification evidence.");
    recommendedActions.push("Block supplier onboarding until legal/compliance clearance is formally re-issued.");
  } else if (hasConflict) {
    decision = "NEEDS MANUAL REVIEW";
    decisionReason =
      "Conflicting information detected across supplier profile and supporting evidence; manual review is mandatory.";
    recommendedActions.push("Reconcile conflicting registration/document records with the supplier.");
  } else if (hasUnverifiedAllegation) {
    decision = "NEEDS MANUAL REVIEW";
    decisionReason =
      "Unverified compliance or sanctions allegation detected. Unverified allegations cannot independently trigger rejection and require manual verification.";
    recommendedActions.push("Conduct authoritative compliance verification before making a final decision.");
  } else if (hasMandatoryFailure || hasExpiredCertification) {
    decision = "NEEDS MANUAL REVIEW";
    decisionReason =
      "Mandatory compliance documentation is missing, expired, or unverified; high scores cannot override mandatory compliance requirements.";
    recommendedActions.push("Request and verify missing or expired mandatory documents.");
  } else if (overallScore < policy.reviewMinScore) {
    if (hasVerifiedNegative && !hasInsufficientEvidence) {
      decision = "REJECTED";
      decisionReason = `Overall score (${overallScore}/100) is below the ${policy.reviewMinScore} threshold with verified adverse performance/compliance findings.`;
      recommendedActions.push("Reject supplier onboarding and issue formal performance/compliance feedback.");
    } else {
      decision = "NEEDS MANUAL REVIEW";
      decisionReason = `Overall score (${overallScore}/100) is low, but missing or unverified evidence cannot alone trigger automatic rejection.`;
      recommendedActions.push("Collect missing due-diligence documentation and perform manual procurement review.");
    }
  } else if (overallScore >= policy.approveMinScore && !hasInsufficientEvidence) {
    decision = "APPROVED";
    decisionReason = `Supplier scored ${overallScore}/100, satisfied all mandatory compliance checks, and passed all seven evaluation domains under ${policy.version}.`;
    recommendedActions.push("Proceed with supplier onboarding and schedule periodic compliance monitoring.");
  } else {
    decision = "NEEDS MANUAL REVIEW";
    decisionReason =
      hasInsufficientEvidence
        ? "Insufficient verified evidence to grant automatic approval; manual verification is required."
        : `Overall score (${overallScore}/100) falls within the ${policy.reviewMinScore}-${policy.approveMinScore - 1} manual review band.`;
    recommendedActions.push("Review flagged risk dimensions and verify outstanding documentation before approval.");
  }

  const riskLevel =
    decision === "REJECTED" || riskAssessment.risk === "High" || overallScore < 60
      ? "HIGH"
      : decision === "NEEDS MANUAL REVIEW" || riskAssessment.risk === "Medium" || overallScore < 80
        ? "MEDIUM"
        : "LOW";

  // Confidence reflects evidence completeness and absence of conflicts.
  const completenessPenalty = Math.min(0.45, missingDocuments.length * 0.12 + missingInformation.length * 0.06 + conflictingInformation.length * 0.14);
  const confidence = Number(Math.max(0.45, Math.min(0.98, 0.96 - completenessPenalty)).toFixed(2));

  const evidenceHash = computeEvidenceHash(supplier, { policy, documents, extractions });

  return {
    supplier_name: supplier.name || "Unnamed supplier",
    overall_score: overallScore,
    decision,
    risk_level: riskLevel,
    confidence,
    category_scores: categoryScores,
    positive_findings: positiveFindings,
    negative_findings: negativeFindings,
    missing_documents: missingDocuments,
    missing_information: missingInformation,
    conflicting_information: conflictingInformation,
    evidence_references: evidenceReferences,
    decision_reason: decisionReason,
    recommended_actions: recommendedActions,
    deterministic_risk: riskAssessment,
    flags: {
      hasVerifiedDisqualification,
      hasMandatoryFailure,
      hasExpiredCertification,
      hasUnverifiedAllegation,
      hasConflict,
      hasInsufficientEvidence,
    },
    policy_version: policy.version,
    evidence_hash: evidenceHash,
  };
}
