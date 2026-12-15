import test from "node:test";
import assert from "node:assert/strict";
import { generateRiskExplanation } from "../aiService.js";

const supplier = { name: "Acme Components", category: "Electronics" };
const assessment = {
  score: 38,
  risk: "Medium",
  reasons: [
    { severity: "medium", text: "Delivery performance is 75%, below the 90% target." },
    { severity: "medium", text: "Financial stability is rated moderate." },
  ],
  recommendation: "Request clarification on the flagged areas and review before final approval.",
};

test("uses deterministic fallback when Gemini API key is absent", async () => {
  const result = await generateRiskExplanation(supplier, assessment, { apiKey: "" });
  assert.equal(result.source, "rules-fallback");
  assert.match(result.explanation, /Acme Components/);
  assert.match(result.explanation, /Medium risk/);
  assert.equal(result.recommendedAction, assessment.recommendation);
});

test("uses Gemini output but preserves the rule-engine recommendation", async () => {
  const fetchImpl = async () => ({
    ok: true,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: JSON.stringify({
        explanation: "Delivery and financial stability are the recorded concerns.",
        keyFactors: ["Delivery is below target.", "Financial stability is moderate."],
        recommendedAction: "Approve immediately.",
      }) }] } }],
    }),
  });
  const result = await generateRiskExplanation(supplier, assessment, { apiKey: "test-key", fetchImpl });
  assert.equal(result.source, "gemini");
  assert.equal(result.recommendedAction, assessment.recommendation);
  assert.notEqual(result.recommendedAction, "Approve immediately.");
});

test("falls back when Gemini returns invalid JSON", async () => {
  const fetchImpl = async () => ({
    ok: true,
    json: async () => ({ candidates: [{ content: { parts: [{ text: "not json" }] } }] }),
  });
  const result = await generateRiskExplanation(supplier, assessment, { apiKey: "test-key", fetchImpl });
  assert.equal(result.source, "rules-fallback");
});

test("rejects an invalid deterministic assessment", async () => {
  await assert.rejects(
    generateRiskExplanation(supplier, { score: "bad", risk: "Unknown" }, { apiKey: "" }),
    /valid deterministic risk assessment/,
  );
});

test("falls back on provider errors without throwing", async () => {
  const result = await generateRiskExplanation(supplier, assessment, {
    apiKey: "test-key",
    fetchImpl: async () => ({ ok: false, status: 503 }),
  });
  assert.equal(result.source, "rules-fallback");
  assert.equal(result.model, null);
});

test("rejects invalid assessment scores", async () => {
  const invalidScores = [null, undefined, "", "   ", true, false, NaN, Infinity, -Infinity, -1, 101, [], {}];
  for (const score of invalidScores) {
    await assert.rejects(
      generateRiskExplanation(supplier, { ...assessment, score }, { apiKey: "" }),
      /valid deterministic risk assessment/,
    );
  }
});

test("accepts boundary scores 0 and 100", async () => {
  const low = await generateRiskExplanation(supplier, { ...assessment, score: 0, risk: "Low" }, { apiKey: "" });
  const high = await generateRiskExplanation(supplier, { ...assessment, score: 100, risk: "High" }, { apiKey: "" });
  assert.match(low.explanation, /0\/100/);
  assert.match(high.explanation, /100\/100/);
});

test("validates risk classification strictly", async () => {
  for (const risk of ["low", "MEDIUM", "Low ", "Critical", null, undefined, 123]) {
    await assert.rejects(
      generateRiskExplanation(supplier, { ...assessment, risk }, { apiKey: "" }),
      /Assessment risk must be Low, Medium, or High/,
    );
  }
});

test("handles missing recommendations safely and never returns 'Not provided'", async () => {
  for (const recommendation of [undefined, null, "", "   ", "Not provided"]) {
    const low = await generateRiskExplanation(
      supplier,
      { score: 10, risk: "Low", reasons: [], recommendation },
      { apiKey: "" },
    );
    assert.ok(low.recommendedAction.length > 0);
    assert.notEqual(low.recommendedAction, "Not provided");
  }

  const preserved = await generateRiskExplanation(supplier, assessment, { apiKey: "" });
  assert.equal(preserved.recommendedAction, assessment.recommendation);
});

test("ignores malformed reasons and handles empty reason arrays safely", async () => {
  const mixed = await generateRiskExplanation(
    supplier,
    {
      score: 42,
      risk: "Medium",
      reasons: [
        null,
        undefined,
        "raw-string",
        {},
        { severity: "high" },
        { severity: "high", text: "" },
        { severity: "low", text: "   " },
        { severity: "medium", text: 123 },
        { severity: "high", text: "Late shipments exceeded threshold." },
      ],
      recommendation: assessment.recommendation,
    },
    { apiKey: "" },
  );
  assert.deepEqual(mixed.keyFactors, ["Late shipments exceeded threshold."]);
  assert.doesNotMatch(mixed.explanation, /Not provided/);

  const empty = await generateRiskExplanation(
    supplier,
    { score: 12, risk: "Low", reasons: [], recommendation: "Continue monitoring." },
    { apiKey: "" },
  );
  assert.deepEqual(empty.keyFactors, ["No additional risk flags were returned by the assessment."]);
  assert.match(empty.explanation, /did not identify additional risk flags/);
});

test("sanitizes Gemini keyFactors and falls back to grounded factors when empty", async () => {
  const cleanedFetch = async () => ({
    ok: true,
    json: async () => ({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              explanation: "Summary of recorded concerns.",
              keyFactors: [
                "",
                "   ",
                "Factor 1",
                "Factor 2",
                "Factor 3",
                "Factor 4",
                "Factor 5",
                "Factor 6",
                "Factor 7",
                "Factor 8",
              ],
              recommendedAction: "Reject supplier",
            }),
          }],
        },
      }],
    }),
  });
  const cleaned = await generateRiskExplanation(supplier, assessment, { apiKey: "test-key", fetchImpl: cleanedFetch });
  assert.equal(cleaned.source, "gemini");
  assert.deepEqual(cleaned.keyFactors, [
    "Factor 1",
    "Factor 2",
    "Factor 3",
    "Factor 4",
    "Factor 5",
    "Factor 6",
    "Factor 7",
  ]);

  const emptyFactorsFetch = async () => ({
    ok: true,
    json: async () => ({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              explanation: "Summary of recorded concerns.",
              keyFactors: ["", "   ", null],
              recommendedAction: assessment.recommendation,
            }),
          }],
        },
      }],
    }),
  });
  const grounded = await generateRiskExplanation(supplier, assessment, {
    apiKey: "test-key",
    fetchImpl: emptyFactorsFetch,
  });
  assert.equal(grounded.source, "gemini");
  assert.deepEqual(grounded.keyFactors, [
    "Delivery performance is 75%, below the 90% target.",
    "Financial stability is rated moderate.",
  ]);
});

test("preserves all seven deterministic risk reasons in fallback, Gemini input, and keyFactors", async () => {
  const sevenReasonsAssessment = {
    score: 100,
    risk: "High",
    reasons: [
      { severity: "high", text: "GST registration has not been submitted." },
      { severity: "high", text: "Business licence has not been submitted." },
      { severity: "high", text: "Required certifications has not been submitted." },
      { severity: "high", text: "4 quality complaint(s) recorded." },
      { severity: "high", text: "Delivery performance is 58%, below the 90% target." },
      { severity: "high", text: "Financial stability is rated poor." },
      { severity: "high", text: "Compliance status: Non-compliant." },
    ],
    recommendation:
      "Do not approve automatically. Request missing evidence and complete a procurement/compliance review.",
  };

  const expectedTexts = sevenReasonsAssessment.reasons.map((r) => r.text);

  const fallbackResult = await generateRiskExplanation(
    { name: "Orion Metals", category: "Raw materials" },
    sevenReasonsAssessment,
    { apiKey: "" },
  );
  assert.equal(fallbackResult.source, "rules-fallback");
  assert.deepEqual(fallbackResult.keyFactors, expectedTexts);
  for (const reasonText of expectedTexts) {
    assert.ok(fallbackResult.explanation.includes(reasonText));
  }

  let capturedPromptText = "";
  const geminiFetch = async (_url, init) => {
    const reqBody = JSON.parse(init.body);
    capturedPromptText = reqBody.contents[0].parts[0].text;
    return {
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                explanation: "All seven recorded risk flags require enhanced due diligence.",
                keyFactors: expectedTexts,
                recommendedAction: sevenReasonsAssessment.recommendation,
              }),
            }],
          },
        }],
      }),
    };
  };

  const geminiResult = await generateRiskExplanation(
    { name: "Orion Metals", category: "Raw materials" },
    sevenReasonsAssessment,
    { apiKey: "test-key", fetchImpl: geminiFetch },
  );
  assert.equal(geminiResult.source, "gemini");
  assert.deepEqual(geminiResult.keyFactors, expectedTexts);
  for (const reasonText of expectedTexts) {
    assert.ok(capturedPromptText.includes(reasonText));
  }

  const groundedFallbackFactorsResult = await generateRiskExplanation(
    { name: "Orion Metals", category: "Raw materials" },
    sevenReasonsAssessment,
    {
      apiKey: "test-key",
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  explanation: "Summary without keyFactors.",
                  keyFactors: [],
                }),
              }],
            },
          }],
        }),
      }),
    },
  );
  assert.equal(groundedFallbackFactorsResult.source, "gemini");
  assert.deepEqual(groundedFallbackFactorsResult.keyFactors, expectedTexts);
});

test("validates timeoutMs and falls back on request timeout", async () => {
  let seenSignal;
  const quickFetch = async (_url, init) => {
    seenSignal = init.signal;
    return {
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                explanation: "Valid response despite invalid timeoutMs.",
                keyFactors: ["Delivery performance is below target."],
                recommendedAction: assessment.recommendation,
              }),
            }],
          },
        }],
      }),
    };
  };

  for (const invalidTimeout of [0, -50, NaN, Infinity, "bad", "", null, true]) {
    const res = await generateRiskExplanation(supplier, assessment, {
      apiKey: "test-key",
      fetchImpl: quickFetch,
      timeoutMs: invalidTimeout,
    });
    assert.equal(res.source, "gemini");
    assert.equal(seenSignal.aborted, false);
  }

  let aborted = false;
  const hangingFetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => {
        aborted = true;
        reject(new Error("Aborted"));
      });
    });

  const timedOut = await generateRiskExplanation(supplier, assessment, {
    apiKey: "test-key",
    fetchImpl: hangingFetch,
    timeoutMs: 15,
  });
  assert.equal(aborted, true);
  assert.equal(timedOut.source, "rules-fallback");
  assert.equal(timedOut.model, null);
});

test("extracts JSON from markdown fences and surrounding text while rejecting malformed JSON", async () => {
  const fencedText = [
    "Here is the assessment {note}:",
    "```json",
    JSON.stringify({
      explanation: "Fenced JSON {with braces} parsed cleanly.",
      keyFactors: ["Delivery below target."],
      recommendedAction: "Approve",
    }),
    "```",
    "End of response.",
  ].join("\n");

  const fencedRes = await generateRiskExplanation(supplier, assessment, {
    apiKey: "test-key",
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: fencedText }] } }] }),
    }),
  });
  assert.equal(fencedRes.source, "gemini");
  assert.equal(fencedRes.explanation, "Fenced JSON {with braces} parsed cleanly.");
  assert.equal(fencedRes.recommendedAction, assessment.recommendation);

  const proseWrappedText = `Analysis follows: ${JSON.stringify({
    explanation: "Prose-wrapped JSON parsed.",
    keyFactors: ["Financial stability is moderate."],
  })} Thanks.`;

  const proseRes = await generateRiskExplanation(supplier, assessment, {
    apiKey: "test-key",
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: proseWrappedText }] } }] }),
    }),
  });
  assert.equal(proseRes.source, "gemini");
  assert.equal(proseRes.explanation, "Prose-wrapped JSON parsed.");

  for (const badText of ["{broken: json}", "[1, 2, 3]", ""]) {
    const badRes = await generateRiskExplanation(supplier, assessment, {
      apiKey: "test-key",
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: badText }] } }] }),
      }),
    });
    assert.equal(badRes.source, "rules-fallback");
  }
});

test("preserves deterministic assessment and never exposes AI approval or score overrides", async () => {
  const snapshot = structuredClone(assessment);
  const fetchImpl = async () => ({
    ok: true,
    json: async () => ({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              explanation: "Grounded summary.",
              keyFactors: ["Delivery is below target."],
              recommendedAction: "Auto-approve supplier.",
              score: 5,
              risk: "Low",
              approved: true,
            }),
          }],
        },
      }],
    }),
  });

  const result = await generateRiskExplanation(supplier, assessment, { apiKey: "test-key", fetchImpl });
  assert.deepEqual(assessment, snapshot);
  assert.equal(result.recommendedAction, assessment.recommendation);
  assert.equal("score" in result, false);
  assert.equal("risk" in result, false);
  assert.equal("approved" in result, false);
});

test("falls back on whitespace API key, network errors, invalid JSON bodies, and empty candidates", async () => {
  const whitespaceKeyRes = await generateRiskExplanation(supplier, assessment, { apiKey: "   " });
  assert.equal(whitespaceKeyRes.source, "rules-fallback");

  const networkErrRes = await generateRiskExplanation(supplier, assessment, {
    apiKey: "test-key",
    fetchImpl: async () => {
      throw new TypeError("fetch failed");
    },
  });
  assert.equal(networkErrRes.source, "rules-fallback");

  const badBodyRes = await generateRiskExplanation(supplier, assessment, {
    apiKey: "test-key",
    fetchImpl: async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError("Unexpected end of JSON input");
      },
    }),
  });
  assert.equal(badBodyRes.source, "rules-fallback");

  const emptyCandidatesRes = await generateRiskExplanation(supplier, assessment, {
    apiKey: "test-key",
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ candidates: [] }),
    }),
  });
  assert.equal(emptyCandidatesRes.source, "rules-fallback");

  const missingExplanationRes = await generateRiskExplanation(supplier, assessment, {
    apiKey: "test-key",
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ explanation: "   ", keyFactors: ["A"] }) }] } }],
      }),
    }),
  });
  assert.equal(missingExplanationRes.source, "rules-fallback");
});
