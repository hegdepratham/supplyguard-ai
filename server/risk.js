export function assessSupplier(s) {
  let score = 0;
  const reasons = [];
  const docs = [
    ["GST registration", s.gstSubmitted],
    ["Business licence", s.licenceSubmitted],
    ["Required certifications", s.certificationsSubmitted]
  ];
  const missing = docs.filter(([, ok]) => !ok);
  score += Math.min(30, missing.length * 10);
  missing.forEach(([name]) => reasons.push({ severity: "high", text: `${name} has not been submitted.` }));

  const complaints = Number(s.qualityComplaints || 0);
  const qualityPoints = Math.min(25, complaints * 8);
  score += qualityPoints;
  if (complaints > 0) reasons.push({ severity: complaints >= 3 ? "high" : "medium", text: `${complaints} quality complaint(s) recorded.` });

  const delivery = Number(s.deliveryScore ?? 100);
  const deliveryPoints = delivery >= 90 ? 0 : delivery >= 75 ? 8 : delivery >= 60 ? 14 : 20;
  score += deliveryPoints;
  if (delivery < 90) reasons.push({ severity: delivery < 75 ? "high" : "medium", text: `Delivery performance is ${delivery}%, below the 90% target.` });

  const financial = s.financialStability || "Good";
  const financialPoints = financial === "Poor" ? 15 : financial === "Moderate" ? 8 : 0;
  score += financialPoints;
  if (financial !== "Good") reasons.push({ severity: financial === "Poor" ? "high" : "medium", text: `Financial stability is rated ${financial.toLowerCase()}.` });

  const compliance = s.complianceStatus || "Compliant";
  const compliancePoints = compliance === "Non-compliant" ? 10 : compliance === "Under review" ? 5 : 0;
  score += compliancePoints;
  if (compliance !== "Compliant") reasons.push({ severity: compliance === "Non-compliant" ? "high" : "medium", text: `Compliance status: ${compliance}.` });

  score = Math.min(100, score);
  const mandatoryMissing = !s.gstSubmitted || !s.licenceSubmitted || !s.certificationsSubmitted;
  const risk = mandatoryMissing || score >= 60 ? "High" : score >= 30 ? "Medium" : "Low";
  if (!reasons.length) reasons.push({ severity: "low", text: "Documentation is complete and recorded performance is within target." });
  const recommendation = risk === "High"
    ? "Do not approve automatically. Request missing evidence and complete a procurement/compliance review."
    : risk === "Medium"
      ? "Request clarification on the flagged areas and review before final approval."
      : "Supplier meets the configured screening thresholds. Proceed with normal approval checks.";
  return { score, risk, reasons, recommendation };
}
