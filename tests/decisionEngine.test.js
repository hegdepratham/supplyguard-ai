import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSupplier } from "../server/decisionEngine.js";
import { processUploadedDocument } from "../server/documentProcessor.js";
import { generateSupplierDecisionIntelligence } from "../server/aiService.js";

const strongSupplier = {
  id: 101,
  name: "Apex Manufacturing",
  registrationNumber: "GST-29AAACA1001A1Z5",
  category: "Precision parts",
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
  infrastructureRating: "Modern",
  workforceAvailability: "Adequate",
  defectRate: 0.4,
  qualityCertifications: "ISO 9001",
  qmsVerified: 1,
  dataProtectionPractices: "Strong",
  securityCertifications: "ISO 27001",
  previousDataBreaches: 0,
  cyberRiskIndicator: "Low",
  environmentalCompliance: "Compliant",
  ethicalLaborPractices: "Verified",
  esgScore: 86,
  yearsInOperation: 12,
  verifiedCustomerReviews: 4.8,
  contractPerformance: "Exceeds",
  certExpiryDate: "2028-12-31",
  licenceExpiryDate: "2028-12-31",
};

test("decisionEngine: approves strong verified supplier with score >= 80", () => {
  const res = evaluateSupplier(strongSupplier, { now: new Date("2026-06-01T00:00:00Z") });
  assert.equal(res.decision, "APPROVED");
  assert.equal(res.risk_level, "LOW");
  assert.ok(res.overall_score >= 80);
  assert.equal(Object.keys(res.category_scores).length, 7);
  assert.ok(res.positive_findings.length > 0);
});

test("decisionEngine: rejects supplier with verified mandatory compliance violation or verified sanctions match", () => {
  const violation = evaluateSupplier({
    ...strongSupplier,
    complianceStatus: "Non-compliant",
    verifiedComplianceViolation: 1,
  });
  assert.equal(violation.decision, "REJECTED");
  assert.equal(violation.risk_level, "HIGH");
  assert.ok(violation.negative_findings.some((f) => /compliance violation/i.test(f)));

  const sanctions = evaluateSupplier({
    ...strongSupplier,
    sanctionsMatch: 1,
    sanctionsVerified: 1,
  });
  assert.equal(sanctions.decision, "REJECTED");
  assert.ok(sanctions.negative_findings.some((f) => /sanctions/i.test(f)));
});

test("decisionEngine: high score never overrides mandatory compliance failure or expired certification", () => {
  const missingDoc = evaluateSupplier({
    ...strongSupplier,
    gstSubmitted: 0,
  });
  assert.notEqual(missingDoc.decision, "APPROVED");
  assert.equal(missingDoc.decision, "NEEDS MANUAL REVIEW");
  assert.ok(missingDoc.missing_documents.includes("GST Registration Certificate"));

  const expiredCert = evaluateSupplier(
    {
      ...strongSupplier,
      certExpiryDate: "2025-01-01",
    },
    { now: new Date("2026-06-01T00:00:00Z") }
  );
  assert.equal(expiredCert.decision, "NEEDS MANUAL REVIEW");
  assert.equal(expiredCert.flags.hasExpiredCertification, true);
});

test("decisionEngine: missing information and unverified allegations never independently trigger rejection", () => {
  const missingInfo = evaluateSupplier({
    ...strongSupplier,
    gstSubmitted: 0,
    licenceSubmitted: 0,
    certificationsSubmitted: 0,
    mandatoryDocsVerified: 0,
    annualRevenue: "Unknown",
    debtLevel: "Unknown",
    creditRating: "Unrated",
    environmentalCompliance: "Unknown",
    deliveryScore: 65,
    financialStability: "Moderate",
    complianceStatus: "Under review",
  });
  assert.equal(missingInfo.decision, "NEEDS MANUAL REVIEW");
  assert.notEqual(missingInfo.decision, "REJECTED");

  const unverifiedAllegation = evaluateSupplier({
    ...strongSupplier,
    sanctionsMatch: 1,
    sanctionsVerified: 0,
    unverifiedAllegations: "Unverified trade media rumor",
  });
  assert.equal(unverifiedAllegation.decision, "NEEDS MANUAL REVIEW");
  assert.notEqual(unverifiedAllegation.decision, "REJECTED");
});

test("decisionEngine: conflicting information triggers NEEDS MANUAL REVIEW", () => {
  const conflict = evaluateSupplier({
    ...strongSupplier,
    conflictingInfoNotes: "ISO certificate serial differs from registry",
  });
  assert.equal(conflict.decision, "NEEDS MANUAL REVIEW");
  assert.ok(conflict.conflicting_information.length > 0);
});

test("decisionEngine: never auto-approves when uploaded documents are still unverified", () => {
  const unverifiedDocs = evaluateSupplier(strongSupplier, {
    documents: [
      { docType: "gst_certificate", status: "Uploaded", originalName: "gst.pdf" },
      { docType: "business_licence", status: "Verified", originalName: "lic.pdf" },
      { docType: "required_certifications", status: "Verified", originalName: "iso.pdf" },
    ],
  });
  assert.equal(unverifiedDocs.decision, "NEEDS MANUAL REVIEW");
});

test("documentProcessor: extracts registration, detects expiry, and flags mismatches", () => {
  const pdfContent = Buffer.from(
    "%PDF-1.4\n1 0 obj\n<<>>\nendobj\nstream\n(GST Registration Certificate GST-29OTHER9999X1Z1 Valid Until: 2024-05-01) Tj\nendstream\n%%EOF\n"
  );
  const extracted = processUploadedDocument({
    supplier: { registrationNumber: "GST-29AAACA1001A1Z5" },
    docType: "gst_certificate",
    originalName: "gst.pdf",
    mimeType: "application/pdf",
    buffer: pdfContent,
    status: "Uploaded",
    now: new Date("2026-06-01T00:00:00Z"),
  });
  assert.equal(extracted.detectedDocType, "gst_certificate");
  assert.equal(extracted.extractedRegistration, "GST-29OTHER9999X1Z1");
  assert.equal(extracted.extractedExpiryDate, "2024-05-01");
  assert.equal(extracted.isExpired, true);
  assert.equal(extracted.verificationState, "unverified");
  assert.ok(extracted.inconsistencies.length >= 2);
});

test("aiService: generateSupplierDecisionIntelligence falls back safely and cannot override deterministic scores/decisions", async () => {
  const deterministic = evaluateSupplier(strongSupplier, { now: new Date("2026-06-01T00:00:00Z") });

  const fallback = await generateSupplierDecisionIntelligence(strongSupplier, deterministic, [], { apiKey: "" });
  assert.equal(fallback.source, "rules-fallback");
  assert.equal(fallback.decision, "APPROVED");
  assert.equal(fallback.overall_score, deterministic.overall_score);

  const errorFallback = await generateSupplierDecisionIntelligence(strongSupplier, deterministic, [], {
    apiKey: "test-key",
    fetchImpl: async () => ({ ok: false, status: 500 }),
  });
  assert.equal(errorFallback.source, "rules-fallback");

  const overrideAttempt = await generateSupplierDecisionIntelligence(
    strongSupplier,
    { ...deterministic, decision: "REJECTED", overall_score: 42, risk_level: "HIGH" },
    [],
    {
      apiKey: "test-key",
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      decision: "APPROVED",
                      overall_score: 99,
                      risk_level: "LOW",
                      decision_reason: "Grounded summary from provider.",
                      ai_summary: "Provider explanation.",
                      positive_findings: ["Verified quality"],
                      negative_findings: ["Verified compliance issue"],
                      recommended_actions: ["Escalate to compliance"],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }),
    }
  );
  assert.equal(overrideAttempt.source, "gemini");
  assert.equal(overrideAttempt.decision, "REJECTED");
  assert.equal(overrideAttempt.overall_score, 42);
  assert.equal(overrideAttempt.risk_level, "HIGH");
});
