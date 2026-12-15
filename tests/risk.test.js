import test from 'node:test';
import assert from 'node:assert/strict';
import { assessSupplier } from '../server/risk.js';

const healthySupplier = (overrides = {}) => ({
  gstSubmitted: true,
  licenceSubmitted: true,
  certificationsSubmitted: true,
  deliveryScore: 100,
  qualityComplaints: 0,
  financialStability: 'Good',
  complianceStatus: 'Compliant',
  ...overrides,
});

test('classifies a fully compliant supplier with good performance as Low risk', () => {
  const result = assessSupplier(healthySupplier());
  assert.equal(result.score, 0);
  assert.equal(result.risk, 'Low');
  assert.match(result.reasons[0].text, /Documentation is complete/);
  assert.ok(result.recommendation);
});

test('forces High risk when any mandatory document is missing', () => {
  for (const field of ['gstSubmitted', 'licenceSubmitted', 'certificationsSubmitted']) {
    const result = assessSupplier(healthySupplier({ [field]: false }));
    assert.equal(result.risk, 'High', `${field} should force High risk`);
    assert.ok(result.reasons.some(reason => reason.severity === 'high'));
  }
});

test('adds 10 points for each missing mandatory document, up to 30', () => {
  assert.equal(assessSupplier(healthySupplier({ gstSubmitted: false })).score, 10);
  assert.equal(assessSupplier(healthySupplier({ gstSubmitted: false, licenceSubmitted: false })).score, 20);
  assert.equal(assessSupplier(healthySupplier({ gstSubmitted: false, licenceSubmitted: false, certificationsSubmitted: false })).score, 30);
});

test('applies delivery score bands at their boundaries', () => {
  const cases = [[100, 0], [90, 0], [89, 8], [75, 8], [74, 14], [60, 14], [59, 20], [0, 20]];
  for (const [deliveryScore, expected] of cases) {
    assert.equal(assessSupplier(healthySupplier({ deliveryScore })).score, expected, `delivery ${deliveryScore}`);
  }
});

test('increases quality risk by 8 points per complaint, capped at 25', () => {
  assert.equal(assessSupplier(healthySupplier({ qualityComplaints: 1 })).score, 8);
  assert.equal(assessSupplier(healthySupplier({ qualityComplaints: 2 })).score, 16);
  assert.equal(assessSupplier(healthySupplier({ qualityComplaints: 4 })).score, 25);
  assert.equal(assessSupplier(healthySupplier({ qualityComplaints: 20 })).score, 25);
});

test('applies financial stability and compliance weights', () => {
  assert.equal(assessSupplier(healthySupplier({ financialStability: 'Moderate' })).score, 8);
  assert.equal(assessSupplier(healthySupplier({ financialStability: 'Poor' })).score, 15);
  assert.equal(assessSupplier(healthySupplier({ complianceStatus: 'Under review' })).score, 5);
  assert.equal(assessSupplier(healthySupplier({ complianceStatus: 'Non-compliant' })).score, 10);
});

test('classifies scores at Low, Medium and High thresholds', () => {
  assert.equal(assessSupplier(healthySupplier({ qualityComplaints: 3 })).risk, 'Low'); // 24
  assert.equal(assessSupplier(healthySupplier({ qualityComplaints: 3, complianceStatus: 'Under review' })).score, 29);
  assert.equal(assessSupplier(healthySupplier({ qualityComplaints: 3, financialStability: 'Moderate' })).risk, 'Medium'); // 32
  assert.equal(assessSupplier(healthySupplier({ qualityComplaints: 20, deliveryScore: 0, financialStability: 'Poor' })).risk, 'High'); // 60
});

test('caps the overall score at 100', () => {
  const result = assessSupplier(healthySupplier({
    gstSubmitted: false,
    licenceSubmitted: false,
    certificationsSubmitted: false,
    deliveryScore: 0,
    qualityComplaints: 100,
    financialStability: 'Poor',
    complianceStatus: 'Non-compliant',
  }));
  assert.equal(result.score, 100);
  assert.equal(result.risk, 'High');
});

test('returns an explanation and recommendation for every assessment', () => {
  for (const supplier of [healthySupplier(), healthySupplier({ qualityComplaints: 4 }), healthySupplier({ gstSubmitted: false })]) {
    const result = assessSupplier(supplier);
    assert.ok(Array.isArray(result.reasons) && result.reasons.length > 0);
    assert.equal(typeof result.recommendation, 'string');
    assert.ok(result.recommendation.length > 0);
  }
});

test('treats malformed delivery scores as High risk instead of silently lowering risk', () => {
  for (const deliveryScore of ['not-a-number', -1, 101]) {
    const result = assessSupplier(healthySupplier({ deliveryScore }));
    assert.equal(result.risk, 'High');
    assert.ok(result.reasons.some(reason => /Delivery performance is invalid/.test(reason.text)));
  }
});

test('treats invalid complaint counts as High risk', () => {
  for (const qualityComplaints of [-1, 1.5, 'unknown']) {
    const result = assessSupplier(healthySupplier({ qualityComplaints }));
    assert.equal(result.risk, 'High');
    assert.ok(result.reasons.some(reason => /complaint count is invalid/i.test(reason.text)));
  }
});

test('does not treat the string false as a submitted mandatory document', () => {
  const result = assessSupplier(healthySupplier({ gstSubmitted: 'false' }));
  assert.equal(result.risk, 'High');
  assert.ok(result.reasons.some(reason => /GST registration has not been submitted/.test(reason.text)));
});

test('treats unknown financial or compliance values as High risk for manual review', () => {
  assert.equal(assessSupplier(healthySupplier({ financialStability: 'Unknown' })).risk, 'High');
  assert.equal(assessSupplier(healthySupplier({ complianceStatus: 'Unknown' })).risk, 'High');
});

test('handles null, undefined, and non-object supplier inputs safely without throwing', () => {
  for (const invalidInput of [null, undefined, [], 'invalid-supplier', 42]) {
    const result = assessSupplier(invalidInput);
    assert.equal(result.risk, 'High');
    assert.ok(result.score >= 30);
    assert.ok(Array.isArray(result.reasons) && result.reasons.length > 0);
    assert.ok(result.reasons.some(reason => reason.severity === 'high'));
    assert.equal(typeof result.recommendation, 'string');
    assert.ok(result.recommendation.length > 0);
  }
  const nullResult = assessSupplier(null);
  assert.ok(nullResult.reasons.some(reason => /Supplier record is missing or invalid/.test(reason.text)));
});

test('rejects boolean values passed as numeric metrics', () => {
  for (const deliveryScore of [true, false]) {
    const result = assessSupplier(healthySupplier({ deliveryScore }));
    assert.equal(result.risk, 'High');
    assert.ok(result.reasons.some(reason => /Delivery performance is invalid/.test(reason.text)));
  }
  for (const qualityComplaints of [true, false]) {
    const result = assessSupplier(healthySupplier({ qualityComplaints }));
    assert.equal(result.risk, 'High');
    assert.ok(result.reasons.some(reason => /complaint count is invalid/i.test(reason.text)));
  }
});

test('rejects arrays and objects passed as numeric metrics', () => {
  for (const deliveryScore of [[], [95], {}]) {
    const result = assessSupplier(healthySupplier({ deliveryScore }));
    assert.equal(result.risk, 'High');
    assert.ok(result.reasons.some(reason => /Delivery performance is invalid/.test(reason.text)));
  }
  for (const qualityComplaints of [[], [0], {}]) {
    const result = assessSupplier(healthySupplier({ qualityComplaints }));
    assert.equal(result.risk, 'High');
    assert.ok(result.reasons.some(reason => /complaint count is invalid/i.test(reason.text)));
  }
});

test('rejects whitespace-only numeric strings instead of coercing to zero', () => {
  for (const blank of [' ', '   ', '\t\n']) {
    const deliveryResult = assessSupplier(healthySupplier({ deliveryScore: blank }));
    assert.equal(deliveryResult.risk, 'High');
    assert.ok(deliveryResult.reasons.some(reason => /Delivery performance is invalid/.test(reason.text)));

    const complaintResult = assessSupplier(healthySupplier({ qualityComplaints: blank }));
    assert.equal(complaintResult.risk, 'High');
    assert.ok(complaintResult.reasons.some(reason => /complaint count is invalid/i.test(reason.text)));
  }
});

test('rejects NaN and Infinity values in numeric metrics', () => {
  for (const badNum of [NaN, Infinity, -Infinity, 'NaN', 'Infinity', '-Infinity']) {
    const deliveryResult = assessSupplier(healthySupplier({ deliveryScore: badNum }));
    assert.equal(deliveryResult.risk, 'High');
    assert.ok(deliveryResult.reasons.some(reason => /Delivery performance is invalid/.test(reason.text)));

    const complaintResult = assessSupplier(healthySupplier({ qualityComplaints: badNum }));
    assert.equal(complaintResult.risk, 'High');
    assert.ok(complaintResult.reasons.some(reason => /complaint count is invalid/i.test(reason.text)));
  }
});

test('rejects decimal complaint counts and out-of-range delivery scores', () => {
  for (const qualityComplaints of [0.5, 1.5, '2.25']) {
    const result = assessSupplier(healthySupplier({ qualityComplaints }));
    assert.equal(result.risk, 'High');
    assert.ok(result.reasons.some(reason => /complaint count is invalid/i.test(reason.text)));
  }
  for (const deliveryScore of [-0.1, -50, 100.1, 150]) {
    const result = assessSupplier(healthySupplier({ deliveryScore }));
    assert.equal(result.risk, 'High');
    assert.ok(result.reasons.some(reason => /Delivery performance is invalid/.test(reason.text)));
  }
  assert.equal(assessSupplier(healthySupplier({ deliveryScore: 89.9 })).score, 8);
  assert.equal(assessSupplier(healthySupplier({ deliveryScore: 74.9 })).score, 14);
  assert.equal(assessSupplier(healthySupplier({ deliveryScore: 59.9 })).score, 20);
});

test('treats empty financialStability and complianceStatus strings as High risk', () => {
  for (const emptyStatus of ['', '   ']) {
    const finResult = assessSupplier(healthySupplier({ financialStability: emptyStatus }));
    assert.equal(finResult.risk, 'High');
    assert.ok(finResult.reasons.some(reason => /Financial stability value is unrecognised/.test(reason.text)));

    const compResult = assessSupplier(healthySupplier({ complianceStatus: emptyStatus }));
    assert.equal(compResult.risk, 'High');
    assert.ok(compResult.reasons.some(reason => /Compliance status is unrecognised/.test(reason.text)));
  }
});

test('rejects unexpected document flag values and accepts SQLite 0/1 flags independently', () => {
  for (const flag of ['true', 'yes', 'on', '0', 0, 2, -1, null, undefined, '', [], {}]) {
    const result = assessSupplier(healthySupplier({ gstSubmitted: flag }));
    assert.equal(result.risk, 'High', `flag ${JSON.stringify(flag)} should force High risk`);
    assert.ok(result.reasons.some(reason => /GST registration has not been submitted/.test(reason.text)));
  }

  for (const field of ['gstSubmitted', 'licenceSubmitted', 'certificationsSubmitted']) {
    for (const submitted of [1, '1']) {
      const okResult = assessSupplier(healthySupplier({ [field]: submitted }));
      assert.equal(okResult.score, 0, `${field}=${JSON.stringify(submitted)} should be treated as submitted`);
      assert.equal(okResult.risk, 'Low');
    }
    for (const missing of [0, '0']) {
      const missingResult = assessSupplier(healthySupplier({ [field]: missing }));
      assert.equal(missingResult.score, 10, `${field}=${JSON.stringify(missing)} should add 10 points`);
      assert.equal(missingResult.risk, 'High', `${field}=${JSON.stringify(missing)} should force High risk`);
    }
  }

  const contractResult = assessSupplier(healthySupplier());
  assert.deepEqual(Object.keys(contractResult).sort(), ['reasons', 'recommendation', 'risk', 'score']);
});

test('classifies exact Low/Medium (29/30) and Medium/High (59/60) score boundaries', () => {
  // 24 (3 complaints) + 5 (Under review) = 29 -> Low
  const at29 = assessSupplier(healthySupplier({ qualityComplaints: 3, complianceStatus: 'Under review' }));
  assert.equal(at29.score, 29);
  assert.equal(at29.risk, 'Low');

  // 20 (delivery 55) + 10 (Non-compliant) = 30 -> Medium
  const at30 = assessSupplier(healthySupplier({ deliveryScore: 55, complianceStatus: 'Non-compliant' }));
  assert.equal(at30.score, 30);
  assert.equal(at30.risk, 'Medium');

  // 25 (4 complaints) + 14 (delivery 70) + 15 (Poor) + 5 (Under review) = 59 -> Medium
  const at59 = assessSupplier(healthySupplier({
    qualityComplaints: 4,
    deliveryScore: 70,
    financialStability: 'Poor',
    complianceStatus: 'Under review',
  }));
  assert.equal(at59.score, 59);
  assert.equal(at59.risk, 'Medium');

  // 25 (4 complaints) + 20 (delivery 55) + 15 (Poor) = 60 -> High
  const at60 = assessSupplier(healthySupplier({
    qualityComplaints: 4,
    deliveryScore: 55,
    financialStability: 'Poor',
  }));
  assert.equal(at60.score, 60);
  assert.equal(at60.risk, 'High');
});

test('returns expected tier-specific recommendations and reason messages', () => {
  const low = assessSupplier(healthySupplier());
  assert.equal(low.recommendation, 'Supplier meets the configured screening thresholds. Proceed with normal approval checks.');
  assert.deepEqual(low.reasons, [{ severity: 'low', text: 'Documentation is complete and recorded performance is within target.' }]);

  const medium = assessSupplier(healthySupplier({
    deliveryScore: 80,
    qualityComplaints: 2,
    financialStability: 'Moderate',
    complianceStatus: 'Under review',
  }));
  assert.equal(medium.score, 37);
  assert.equal(medium.risk, 'Medium');
  assert.equal(medium.recommendation, 'Request clarification on the flagged areas and review before final approval.');
  assert.ok(medium.reasons.some(r => r.severity === 'medium' && r.text === '2 quality complaint(s) recorded.'));
  assert.ok(medium.reasons.some(r => r.severity === 'medium' && r.text === 'Delivery performance is 80%, below the 90% target.'));
  assert.ok(medium.reasons.some(r => r.severity === 'medium' && r.text === 'Financial stability is rated moderate.'));
  assert.ok(medium.reasons.some(r => r.severity === 'medium' && r.text === 'Compliance status: Under review.'));

  const high = assessSupplier(healthySupplier({
    gstSubmitted: false,
    deliveryScore: 70,
    financialStability: 'Poor',
    complianceStatus: 'Non-compliant',
  }));
  assert.equal(high.risk, 'High');
  assert.equal(high.recommendation, 'Do not approve automatically. Request missing evidence and complete a procurement/compliance review.');
  assert.ok(high.reasons.some(r => r.severity === 'high' && r.text === 'GST registration has not been submitted.'));
  assert.ok(high.reasons.some(r => r.severity === 'high' && r.text === 'Delivery performance is 70%, below the 90% target.'));
  assert.ok(high.reasons.some(r => r.severity === 'high' && r.text === 'Financial stability is rated poor.'));
  assert.ok(high.reasons.some(r => r.severity === 'high' && r.text === 'Compliance status: Non-compliant.'));
});
