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
const DEFAULT_TIMEOUT_MS = 8000;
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

async function requestGemini(facts, { apiKey, model, fetchImpl, timeoutMs }) {
  const prompt = [
    "You explain a supplier risk assessment for a procurement manager.",
    "Use only the supplied facts. Do not invent evidence, external verification, financial facts, or regulatory conclusions.",
    "Do not recalculate or change the risk score or risk classification, and never approve or reject a supplier.",
    "Return ONLY valid JSON with exactly these fields: explanation (string), keyFactors (array of strings), recommendedAction (string).",
    "The recommendedAction must restate the supplied rule-engine recommendation, not create a different decision.",
    `ASSESSMENT FACTS: ${JSON.stringify(facts)}`,
  ].join("\n\n");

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
