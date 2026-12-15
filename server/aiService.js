/**
 * Grounded AI explanations for the existing deterministic supplier risk engine.
 * This module never calculates or changes a supplier's risk score.
 *
 * Public contract:
 *   generateRiskExplanation(supplier, assessment, options?) -> Promise<{
 *     explanation: string,
 *     keyFactors: string[],
 *     recommendedAction: string,
 *     source: 'gemini' | 'rules-fallback',
 *     model: string | null
 *   }>
 */

const DEFAULT_MODEL = "gemini-2.5-flash";
const DEFAULT_TIMEOUT_MS = 15000;
const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MAX_TEXT_LENGTH = 700;
const MAX_EXPLANATION_LENGTH = 1600;
const MAX_FACTOR_LENGTH = 300;
const MAX_FACTORS = 7;
const VALID_RISKS = new Set(["Low", "Medium", "High"]);

const DEFAULT_RECOMMENDATIONS = {
  Low: "Proceed with standard onboarding and periodic supplier monitoring.",
  Medium: "Request clarification on the flagged areas and review before final approval.",
  High: "Escalate for enhanced due diligence and withhold approval until critical risks are resolved.",
};

function cleanText(value, fallback = "Not provided", maxLength = MAX_TEXT_LENGTH) {
  if (typeof value !== "string") {
    if (value === null || value === undefined || typeof value === "object") return fallback;
    const text = String(value).trim();
    return text ? text.slice(0, maxLength) : fallback;
  }
  const text = value.trim();
  return text ? text.slice(0, maxLength) : fallback;
}

function parseScore(rawScore) {
  if (typeof rawScore === "boolean" || rawScore === null || rawScore === undefined) {
    return NaN;
  }
  if (typeof rawScore === "string") {
    if (!rawScore.trim()) return NaN;
  } else if (typeof rawScore !== "number") {
    return NaN;
  }
  const score = Number(rawScore);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    return NaN;
  }
  return score === 0 ? 0 : score;
}

function resolveRecommendation(rawRecommendation, risk) {
  if (typeof rawRecommendation === "string") {
    const trimmed = rawRecommendation.trim();
    if (trimmed && trimmed.toLowerCase() !== "not provided") {
      return trimmed.slice(0, MAX_TEXT_LENGTH);
    }
  }
  return DEFAULT_RECOMMENDATIONS[risk];
}

function sanitizeReasons(rawReasons) {
  if (!Array.isArray(rawReasons)) return [];
  const validReasons = [];
  for (const reason of rawReasons) {
    if (!reason || typeof reason !== "object" || Array.isArray(reason)) continue;
    if (typeof reason.text !== "string") continue;
    const text = reason.text.trim();
    if (!text) continue;
    const severity =
      typeof reason.severity === "string" && reason.severity.trim()
        ? reason.severity.trim().slice(0, 50)
        : "medium";
    validReasons.push({
      severity,
      text: text.slice(0, MAX_TEXT_LENGTH),
    });
    if (validReasons.length >= MAX_FACTORS) break;
  }
  return validReasons;
}

function resolveTimeoutMs(rawTimeout) {
  if (typeof rawTimeout !== "number" && typeof rawTimeout !== "string") {
    return DEFAULT_TIMEOUT_MS;
  }
  if (typeof rawTimeout === "string" && !rawTimeout.trim()) {
    return DEFAULT_TIMEOUT_MS;
  }
  const parsed = Number(rawTimeout);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_TIMEOUT_MS;
  }
  return parsed;
}

function resolveModel(optionsModel) {
  const candidate = optionsModel ?? process.env.GEMINI_MODEL;
  if (typeof candidate === "string" && candidate.trim()) {
    return candidate.trim();
  }
  return DEFAULT_MODEL;
}

function buildGroundedFacts(supplier, assessment, score) {
  const safeSupplier = supplier && typeof supplier === "object" ? supplier : {};
  return {
    supplierName: cleanText(safeSupplier.name, "Unnamed supplier"),
    category: cleanText(safeSupplier.category, "Unspecified category"),
    score,
    risk: assessment.risk,
    reasons: sanitizeReasons(assessment.reasons),
    recommendation: resolveRecommendation(assessment.recommendation, assessment.risk),
  };
}

function validateAssessment(assessment) {
  if (!assessment || typeof assessment !== "object" || Array.isArray(assessment)) {
    throw new TypeError("A valid deterministic risk assessment is required.");
  }
  const score = parseScore(assessment.score);
  if (Number.isNaN(score)) {
    throw new TypeError("A valid deterministic risk assessment is required.");
  }
  if (typeof assessment.risk !== "string" || !VALID_RISKS.has(assessment.risk)) {
    throw new TypeError("Assessment risk must be Low, Medium, or High.");
  }
  return score;
}

function getGroundedFallbackFactors(facts) {
  const factors = facts.reasons.map((reason) => reason.text).filter(Boolean);
  return factors.length > 0
    ? factors
    : ["No additional risk flags were returned by the assessment."];
}

function fallbackExplanation(facts) {
  const factors = facts.reasons.map((reason) => reason.text).filter(Boolean);
  const explanation = factors.length
    ? `${facts.supplierName} is classified as ${facts.risk} risk with a score of ${facts.score}/100. The recorded factors are: ${factors.join(" ")}`
    : `${facts.supplierName} is classified as ${facts.risk} risk with a score of ${facts.score}/100. The recorded assessment did not identify additional risk flags.`;

  return {
    explanation,
    keyFactors: getGroundedFallbackFactors(facts),
    recommendedAction: facts.recommendation,
    source: "rules-fallback",
    model: null,
  };
}

function tryParseJsonObject(candidate) {
  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function findBalancedJsonObject(text) {
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "{") continue;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let j = i; j < text.length; j++) {
      const ch = text[j];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === "\"") {
          inString = false;
        }
        continue;
      }
      if (ch === "\"") {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          const parsed = tryParseJsonObject(text.slice(i, j + 1));
          if (parsed) return parsed;
          break;
        }
      }
    }
  }
  return null;
}

function extractJson(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Gemini returned no JSON object.");
  }
  const trimmed = text.trim();

  const direct = tryParseJsonObject(trimmed);
  if (direct) return direct;

  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  for (const match of trimmed.matchAll(fenceRegex)) {
    const block = match[1]?.trim();
    if (!block) continue;
    const fromFence = tryParseJsonObject(block) ?? findBalancedJsonObject(block);
    if (fromFence) return fromFence;
  }

  const fromText = findBalancedJsonObject(trimmed);
  if (fromText) return fromText;

  throw new Error("Gemini returned no JSON object.");
}

function validateAiOutput(value, facts) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("AI response must be a JSON object.");
  }
  if (typeof value.explanation !== "string" || !value.explanation.trim()) {
    throw new Error("AI explanation is missing.");
  }

  const rawFactors = Array.isArray(value.keyFactors) ? value.keyFactors : [];
  const cleanedFactors = rawFactors
    .filter((item) => typeof item === "string")
    .map((item) => item.trim().slice(0, MAX_FACTOR_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_FACTORS);

  // Treat the deterministic assessment as authoritative. Never accept an AI-generated
  // risk label, score, or action that contradicts the configured rule-engine action.
  return {
    explanation: value.explanation.trim().slice(0, MAX_EXPLANATION_LENGTH),
    keyFactors: cleanedFactors.length > 0 ? cleanedFactors : getGroundedFallbackFactors(facts),
    recommendedAction: facts.recommendation,
    source: "gemini",
    model: null,
  };
}

async function callGeminiJsonPrompt(prompt, { apiKey, model, fetchImpl, timeoutMs }) {
  const url = `${API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`Gemini request timed out after ${timeoutMs}ms.`));
    }, timeoutMs);
  });

  try {
    const payload = await Promise.race([
      fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
        }),
        signal: controller.signal,
      }).then(async (response) => {
        if (!response || !response.ok) {
          throw new Error(`Gemini request failed with HTTP ${response?.status ?? "unknown"}.`);
        }
        return response.json();
      }),
      timeoutPromise,
    ]);
    const parts = payload?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts.map((part) => (typeof part?.text === "string" ? part.text : "")).join("")
      : "";
    if (!text.trim()) throw new Error("Gemini returned an empty response.");
    return extractJson(text);
  } finally {
    clearTimeout(timer);
  }
}

async function requestGemini(facts, config) {
  const prompt = [
    "You explain a supplier risk assessment for a procurement manager.",
    "Use only the supplied facts. Do not invent evidence, external verification, financial facts, or regulatory conclusions.",
    "Do not recalculate or change the risk score or risk classification, and never approve or reject a supplier.",
    "Return ONLY valid JSON with exactly these fields: explanation (string), keyFactors (array of strings), recommendedAction (string).",
    "The recommendedAction must restate the supplied rule-engine recommendation, not create a different decision.",
    `ASSESSMENT FACTS: ${JSON.stringify(facts)}`,
  ].join("\n\n");

  return callGeminiJsonPrompt(prompt, config);
}

export async function generateRiskExplanation(supplier, assessment, options = {}) {
  const score = validateAssessment(assessment);
  const safeOptions = options && typeof options === "object" ? options : {};
  const facts = buildGroundedFacts(supplier, assessment, score);

  const rawApiKey = safeOptions.apiKey ?? process.env.GEMINI_API_KEY;
  const apiKey = typeof rawApiKey === "string" ? rawApiKey.trim() : "";
  const model = resolveModel(safeOptions.model);
  const fetchImpl = safeOptions.fetchImpl ?? globalThis.fetch;
  const timeoutMs = resolveTimeoutMs(safeOptions.timeoutMs);

  if (!apiKey || typeof fetchImpl !== "function") return fallbackExplanation(facts);

  try {
    const generated = await requestGemini(facts, { apiKey, model, fetchImpl, timeoutMs });
    return { ...validateAiOutput(generated, facts), model };
  } catch {
    // AI is an optional explanation layer. A provider/network/format failure must
    // never break supplier registration, assessment, or approval workflows.
    return fallbackExplanation(facts);
  }
}

function sanitizeStringArray(arr, maxItems = 10, maxLen = MAX_FACTOR_LENGTH) {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item) => typeof item === "string")
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function buildDecisionFallback(evaluation) {
  const summaryParts = [
    `${evaluation.supplier_name} received an overall score of ${evaluation.overall_score}/100 (${evaluation.risk_level} risk) under policy ${evaluation.policy_version}.`,
    `Automated decision: ${evaluation.decision}.`,
    evaluation.decision_reason,
  ];
  if (evaluation.conflicting_information?.length) {
    summaryParts.push(`Conflicts flagged: ${evaluation.conflicting_information.join(" ")}`);
  }
  return {
    supplier_name: evaluation.supplier_name,
    overall_score: evaluation.overall_score,
    decision: evaluation.decision,
    risk_level: evaluation.risk_level,
    confidence: evaluation.confidence,
    category_scores: { ...evaluation.category_scores },
    positive_findings: [...evaluation.positive_findings],
    negative_findings: [...evaluation.negative_findings],
    missing_documents: [...evaluation.missing_documents],
    missing_information: [...(evaluation.missing_information || [])],
    conflicting_information: [...(evaluation.conflicting_information || [])],
    evidence_references: [...(evaluation.evidence_references || [])],
    decision_reason: evaluation.decision_reason,
    recommended_actions: [...evaluation.recommended_actions],
    ai_summary: summaryParts.join(" ").slice(0, MAX_EXPLANATION_LENGTH),
    fraud_indicators: evaluation.conflicting_information?.length
      ? ["Conflicting registration or document metadata requires verification."]
      : [],
    inconsistencies: [...(evaluation.conflicting_information || [])],
    source: "rules-fallback",
    model: null,
  };
}

/**
 * Generate structured enterprise supplier decision intelligence via Gemini,
 * strictly anchored to the deterministic 7-category evaluation engine.
 * AI can never override overall_score, category_scores, decision, or risk_level.
 */
export async function generateSupplierDecisionIntelligence(
  supplier,
  evaluation,
  documentExtractions = [],
  options = {}
) {
  if (!evaluation || typeof evaluation !== "object" || !evaluation.decision || !evaluation.category_scores) {
    throw new TypeError("A valid deterministic supplier evaluation is required.");
  }

  const safeOptions = options && typeof options === "object" ? options : {};
  const fallback = buildDecisionFallback(evaluation);

  const rawApiKey = safeOptions.apiKey ?? process.env.GEMINI_API_KEY;
  const apiKey = typeof rawApiKey === "string" ? rawApiKey.trim() : "";
  const model = resolveModel(safeOptions.model);
  const fetchImpl = safeOptions.fetchImpl ?? globalThis.fetch;
  const timeoutMs = resolveTimeoutMs(safeOptions.timeoutMs);

  if (!apiKey || typeof fetchImpl !== "function") {
    return fallback;
  }

  const safeContext = {
    supplierName: cleanText(supplier?.name, evaluation.supplier_name),
    category: cleanText(supplier?.category, "Unspecified"),
    overall_score: evaluation.overall_score,
    decision: evaluation.decision,
    risk_level: evaluation.risk_level,
    confidence: evaluation.confidence,
    category_scores: evaluation.category_scores,
    positive_findings: evaluation.positive_findings,
    negative_findings: evaluation.negative_findings,
    missing_documents: evaluation.missing_documents,
    missing_information: evaluation.missing_information || [],
    conflicting_information: evaluation.conflicting_information || [],
    decision_reason: evaluation.decision_reason,
    recommended_actions: evaluation.recommended_actions,
    document_summaries: (Array.isArray(documentExtractions) ? documentExtractions : []).map((d) => ({
      docType: d.docType || d.doc_type,
      verificationState: d.verificationState || d.verification_state || "unverified",
      extractedExpiryDate: d.extractedExpiryDate || d.extracted_expiry_date || null,
      isExpired: Boolean(d.isExpired || d.is_expired),
      inconsistencies: d.inconsistencies || [],
    })),
    policy_version: evaluation.policy_version,
  };

  const prompt = [
    "You are an enterprise procurement risk analyst explaining an automated supplier evaluation.",
    "STRICT RULES:",
    "1. Never invent verification results. Distinguish verified, unverified, and self-reported facts.",
    "2. Never override or change overall_score, category_scores, decision, or risk_level.",
    "3. Only reference facts present in EVALUATION CONTEXT.",
    "Return ONLY valid JSON with keys: decision_reason (string), ai_summary (string), positive_findings (string[]), negative_findings (string[]), recommended_actions (string[]), fraud_indicators (string[]), inconsistencies (string[]).",
    `EVALUATION CONTEXT: ${JSON.stringify(safeContext)}`,
  ].join("\n\n");

  try {
    const generated = await callGeminiJsonPrompt(prompt, { apiKey, model, fetchImpl, timeoutMs });
    if (!generated || typeof generated !== "object" || Array.isArray(generated)) {
      return fallback;
    }

    const aiReason =
      typeof generated.decision_reason === "string" && generated.decision_reason.trim()
        ? generated.decision_reason.trim().slice(0, MAX_TEXT_LENGTH)
        : fallback.decision_reason;
    const aiSummary =
      typeof generated.ai_summary === "string" && generated.ai_summary.trim()
        ? generated.ai_summary.trim().slice(0, MAX_EXPLANATION_LENGTH)
        : aiReason;

    const positiveFindings = sanitizeStringArray(generated.positive_findings);
    const negativeFindings = sanitizeStringArray(generated.negative_findings);
    const recommendedActions = sanitizeStringArray(generated.recommended_actions);
    const fraudIndicators = sanitizeStringArray(generated.fraud_indicators);
    const inconsistencies = sanitizeStringArray(generated.inconsistencies);

    // Deterministic engine values remain authoritative and locked.
    return {
      ...fallback,
      decision_reason: aiReason,
      ai_summary: aiSummary,
      positive_findings: positiveFindings.length ? positiveFindings : fallback.positive_findings,
      negative_findings: negativeFindings.length ? negativeFindings : fallback.negative_findings,
      recommended_actions: recommendedActions.length ? recommendedActions : fallback.recommended_actions,
      fraud_indicators: fraudIndicators.length ? fraudIndicators : fallback.fraud_indicators,
      inconsistencies: inconsistencies.length ? inconsistencies : fallback.inconsistencies,
      source: "gemini",
      model,
    };
  } catch {
    return fallback;
  }
}
