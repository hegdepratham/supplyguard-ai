const hasSubmittedDocument = value => value === true || value === 1 || value === '1';

function parseNumericInput(value, fallback) {
  if (value === undefined || value === null || value === '') {
    return { value: fallback, valid: true };
  }
  // Reject booleans, arrays, objects, symbols, and whitespace-only strings before Number() coercion.
  if (typeof value !== 'number' && typeof value !== 'string') {
    return { value: 0, valid: false };
  }
  if (typeof value === 'string' && value.trim() === '') {
    return { value: 0, valid: false };
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return { value: 0, valid: false };
  }
  return { value: parsed, valid: true };
}

function readNonNegativeInteger(value, fallback = 0) {
  const result = parseNumericInput(value, fallback);
  if (!result.valid || !Number.isInteger(result.value) || result.value < 0) {
    return { value: 0, valid: false };
  }
  return { value: result.value, valid: true };
}

function readDeliveryScore(value, fallback = 100) {
  const result = parseNumericInput(value, fallback);
  if (!result.valid || result.value < 0 || result.value > 100) {
    return { value: 0, valid: false };
  }
  return { value: result.value, valid: true };
}

/**
 * Assesses supplier due-diligence risk using deterministic weighted rules.
 * Preserves existing weights, thresholds, and `{ score, risk, reasons, recommendation }` contract.
 */
export function assessSupplier(input = {}) {
  const isValidRecord = input !== null && typeof input === 'object' && !Array.isArray(input);
  const s = isValidRecord ? input : {};
  let score = 0;
  let requiresManualReview = !isValidRecord;
  const reasons = [];

  if (!isValidRecord) {
    reasons.push({ severity: 'high', text: 'Supplier record is missing or invalid; manual verification is required.' });
  }

  const docs = [
    ['GST registration', s.gstSubmitted],
    ['Business licence', s.licenceSubmitted],
    ['Required certifications', s.certificationsSubmitted],
  ];
  const missing = docs.filter(([, submitted]) => !hasSubmittedDocument(submitted));
  score += Math.min(30, missing.length * 10);
  missing.forEach(([name]) => reasons.push({ severity: 'high', text: `${name} has not been submitted.` }));

  const complaintResult = readNonNegativeInteger(s.qualityComplaints);
  const complaints = complaintResult.value;
  const qualityPoints = complaintResult.valid ? Math.min(25, complaints * 8) : 25;
  score += qualityPoints;
  if (!complaintResult.valid) {
    requiresManualReview = true;
    reasons.push({ severity: 'high', text: 'Quality complaint count is invalid; manual verification is required.' });
  } else if (complaints > 0) {
    reasons.push({ severity: complaints >= 3 ? 'high' : 'medium', text: `${complaints} quality complaint(s) recorded.` });
  }

  const deliveryResult = readDeliveryScore(s.deliveryScore);
  const delivery = deliveryResult.value;
  const deliveryPoints = deliveryResult.valid
    ? delivery >= 90 ? 0 : delivery >= 75 ? 8 : delivery >= 60 ? 14 : 20
    : 20;
  score += deliveryPoints;
  if (!deliveryResult.valid) {
    requiresManualReview = true;
    reasons.push({ severity: 'high', text: 'Delivery performance is invalid or outside 0–100%; manual verification is required.' });
  } else if (delivery < 90) {
    reasons.push({ severity: delivery < 75 ? 'high' : 'medium', text: `Delivery performance is ${delivery}%, below the 90% target.` });
  }

  const financial = s.financialStability ?? 'Good';
  const validFinancial = ['Good', 'Moderate', 'Poor'].includes(financial);
  const financialPoints = validFinancial
    ? financial === 'Poor' ? 15 : financial === 'Moderate' ? 8 : 0
    : 15;
  score += financialPoints;
  if (!validFinancial) {
    requiresManualReview = true;
    reasons.push({ severity: 'high', text: 'Financial stability value is unrecognised; manual verification is required.' });
  } else if (financial !== 'Good') {
    reasons.push({ severity: financial === 'Poor' ? 'high' : 'medium', text: `Financial stability is rated ${financial.toLowerCase()}.` });
  }

  const compliance = s.complianceStatus ?? 'Compliant';
  const validCompliance = ['Compliant', 'Under review', 'Non-compliant'].includes(compliance);
  const compliancePoints = validCompliance
    ? compliance === 'Non-compliant' ? 10 : compliance === 'Under review' ? 5 : 0
    : 10;
  score += compliancePoints;
  if (!validCompliance) {
    requiresManualReview = true;
    reasons.push({ severity: 'high', text: 'Compliance status is unrecognised; manual verification is required.' });
  } else if (compliance !== 'Compliant') {
    reasons.push({ severity: compliance === 'Non-compliant' ? 'high' : 'medium', text: `Compliance status: ${compliance}.` });
  }

  score = Math.min(100, score);
  const mandatoryMissing = missing.length > 0;
  const risk = mandatoryMissing || requiresManualReview || score >= 60
    ? 'High'
    : score >= 30 ? 'Medium' : 'Low';

  if (!reasons.length) {
    reasons.push({ severity: 'low', text: 'Documentation is complete and recorded performance is within target.' });
  }

  const recommendation = risk === 'High'
    ? 'Do not approve automatically. Request missing evidence and complete a procurement/compliance review.'
    : risk === 'Medium'
      ? 'Request clarification on the flagged areas and review before final approval.'
      : 'Supplier meets the configured screening thresholds. Proceed with normal approval checks.';

  return { score, risk, reasons, recommendation };
}
