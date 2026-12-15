import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const GST_PATTERN = /\b(?:GST|GSTIN)(?:\s*(?:Registration|Certificate|Number|No\.?|ID))?[\s:#-]+(?=[0-9A-Z-]*\d)([0-9A-Z-]{6,24})\b/i;
const REG_PATTERN = /\b(?:REG|LIC|LICENCE|LICENSE)(?:\s*(?:Number|No\.?|ID))?[\s#:-]+(?=[0-9A-Z-]*\d)([0-9A-Z-]{4,24})\b/i;
const CERT_PATTERN = /\b(ISO\s*9001|ISO\s*27001|ISO\s*14001|ISO\s*45001|SOC\s*2|SA\s*8000|OHSAS\s*18001)\b/gi;
const EXPIRY_PATTERNS = [
  /\b(?:expir(?:y|es|ation)|valid\s*(?:until|thru|through|till)|validity)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})\b/i,
  /\b(?:expir(?:y|es|ation)|valid\s*(?:until|thru|through|till)|validity)\s*[:\-]?\s*(\d{2}[\/\-]\d{2}[\/\-]\d{4})\b/i,
];

function normalizeExtractedDate(rawDate) {
  if (!rawDate || typeof rawDate !== "string") return null;
  const trimmed = rawDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T23:59:59Z`);
    return Number.isNaN(parsed.getTime()) ? null : trimmed;
  }
  const dmy = trimmed.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
  if (dmy) {
    const iso = `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    const parsed = new Date(`${iso}T23:59:59Z`);
    return Number.isNaN(parsed.getTime()) ? null : iso;
  }
  return null;
}

export function isDateExpired(isoDate, now = new Date()) {
  if (!isoDate || typeof isoDate !== "string") return false;
  const parsed = new Date(`${isoDate.trim()}T23:59:59Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < now.getTime();
}

function extractReadableRuns(str) {
  if (!str) return [];
  const runs = [];
  const tjMatches = str.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
  for (const m of tjMatches) {
    const cleaned = m[1].replace(/\\([()\\])/g, "$1").trim();
    if (cleaned.length >= 2) runs.push(cleaned);
  }
  if (runs.length > 0) return runs;

  const asciiMatches = str.match(/[A-Za-z0-9][A-Za-z0-9\s.,:/\-_@#()]{4,}/g) || [];
  return asciiMatches
    .map((s) => s.trim())
    .filter((s) => !/^(?:obj|endobj|stream|endstream|xref|trailer|startxref|PDF-1\.\d|FlateDecode)$/i.test(s));
}

/**
 * Extract readable text from an uploaded PDF or image buffer without external binaries.
 * Never throws on malformed streams; returns empty string when binary content has no readable text.
 */
export function extractTextFromDocumentBuffer(buffer, mimeType = "") {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return "";
  if (mimeType && mimeType !== "application/pdf") {
    const latin = buffer.toString("latin1");
    const runs = extractReadableRuns(latin).slice(0, 20);
    return runs.join(" ").slice(0, 4000);
  }

  const raw = buffer.toString("latin1");
  const chunks = [];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  for (const match of raw.matchAll(streamRegex)) {
    const body = Buffer.from(match[1], "latin1");
    let textCandidate = match[1];
    try {
      const inflated = zlib.inflateSync(body);
      textCandidate = inflated.toString("utf8");
    } catch {
      // Not Flate-compressed or partial stream; inspect raw stream text safely.
    }
    chunks.push(...extractReadableRuns(textCandidate));
  }

  if (chunks.length === 0) {
    chunks.push(...extractReadableRuns(raw));
  }

  return chunks.join(" ").replace(/\s+/g, " ").trim().slice(0, 4000);
}

export function detectDocumentTypeFromText(text, fallbackDocType = null) {
  if (!text) return fallbackDocType;
  const lower = text.toLowerCase();
  if (/\b(gst|gstin|goods\s+and\s+services\s+tax|tax\s+registration)\b/.test(lower)) {
    return "gst_certificate";
  }
  if (/\b(business\s+licen[cs]e|trade\s+licen[cs]e|certificate\s+of\s+incorporation|municipal\s+licen[cs]e)\b/.test(lower)) {
    return "business_licence";
  }
  if (/\b(iso\s*9001|iso\s*27001|iso\s*14001|soc\s*2|quality\s+certification|compliance\s+certificate)\b/.test(lower)) {
    return "required_certifications";
  }
  return fallbackDocType;
}

/**
 * Process an uploaded document buffer + metadata and cross-check against supplier profile.
 */
export function processUploadedDocument({
  supplier = {},
  docType,
  originalName = "",
  mimeType = "",
  buffer = null,
  status = "Uploaded",
  now = new Date(),
}) {
  const extractedText = Buffer.isBuffer(buffer) ? extractTextFromDocumentBuffer(buffer, mimeType) : "";
  const combinedSource = `${originalName} ${extractedText}`.trim();
  const detectedDocType = detectDocumentTypeFromText(combinedSource, docType);

  const gstMatch = extractedText.match(GST_PATTERN);
  const regMatch = extractedText.match(REG_PATTERN);
  const extractedRegistration = gstMatch ? `GST-${gstMatch[1].replace(/^GST-?/i, "")}` : regMatch ? regMatch[1] : null;

  let extractedExpiryDate = null;
  for (const pattern of EXPIRY_PATTERNS) {
    const m = extractedText.match(pattern);
    if (m) {
      extractedExpiryDate = normalizeExtractedDate(m[1]);
      if (extractedExpiryDate) break;
    }
  }

  const certMatches = Array.from(new Set((extractedText.match(CERT_PATTERN) || []).map((c) => c.replace(/\s+/g, " ").toUpperCase())));
  const expired = extractedExpiryDate ? isDateExpired(extractedExpiryDate, now) : false;

  const inconsistencies = [];
  if (detectedDocType && docType && detectedDocType !== docType) {
    inconsistencies.push(
      `Uploaded file content appears to be '${detectedDocType}' rather than expected '${docType}'.`
    );
  }
  if (
    docType === "gst_certificate" &&
    extractedRegistration &&
    supplier.registrationNumber &&
    !supplier.registrationNumber.toUpperCase().includes(extractedRegistration.replace(/^GST-?/i, "").toUpperCase())
  ) {
    inconsistencies.push(
      `Extracted registration '${extractedRegistration}' does not match supplier registration '${supplier.registrationNumber}'.`
    );
  }
  if (expired) {
    inconsistencies.push(`Document expiry date ${extractedExpiryDate} is in the past.`);
  }

  return {
    docType,
    detectedDocType,
    extractedText: extractedText.slice(0, 1200),
    extractedRegistration,
    extractedExpiryDate,
    extractedCertifications: certMatches,
    isExpired: expired,
    inconsistencies,
    verificationState: status === "Verified" ? "verified" : "unverified",
  };
}

/**
 * Safely read an uploaded file from private storage for re-evaluation if needed.
 */
export function readStoredDocumentBufferSafe(storageDir, storedFilename) {
  if (!storageDir || !storedFilename) return null;
  try {
    const root = path.resolve(storageDir);
    const target = path.resolve(root, storedFilename);
    if (!target.startsWith(root + path.sep)) return null;
    if (!fs.existsSync(target)) return null;
    return fs.readFileSync(target);
  } catch {
    return null;
  }
}
