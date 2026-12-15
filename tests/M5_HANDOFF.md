# M5 Handoff — Risk Engine & QA

## Files created/modified
- Modified `server/risk.js` (M5-owned): preserved existing scoring weights and output contract; added fail-safe validation for `null`/non-object records, booleans, arrays/objects, whitespace-only numeric strings, `NaN`/`Infinity`, decimal complaints, out-of-range delivery scores, empty/unrecognised statuses, and unexpected document flags.
- Created `tests/risk.test.js`: 23 automated tests using Node's built-in test runner.

## Function contract
- Export: `assessSupplier(supplier)`
- Input fields: `gstSubmitted`, `licenceSubmitted`, `certificationsSubmitted`, `deliveryScore`, `qualityComplaints`, `financialStability`, `complianceStatus`.
- Output: `{ score, risk, reasons, recommendation }`.
- Existing valid-input weights and thresholds are unchanged.

## Risk rules validated
- Missing mandatory document: +10 each (up to 30) and forces High risk.
- Quality complaints: +8 each, capped at 25.
- Delivery: >=90 = 0; 75–89 = 8; 60–74 = 14; below 60 = 20.
- Financial: Good = 0; Moderate = 8; Poor = 15.
- Compliance: Compliant = 0; Under review = 5; Non-compliant = 10.
- Overall score capped at 100; Low = 0–29; Medium = 30–59; High = 60–100.
- Invalid delivery/complaint/status data now forces High risk and adds an explanation for manual review, instead of potentially producing an incorrect Low-risk result.

## Test command
From the project root:

```bash
node --test tests/risk.test.js
```

Expected: 23 tests pass. No new dependencies required.

## Request for M1
Please add this script to `package.json` (M1-owned file):

```json
"test": "node --test"
```

Then the team can run all tests using `npm test`.

## Known limitation
This is deterministic rule-based risk scoring, not an external AI model. Gemini can be used separately to generate natural-language explanations, but must not override the deterministic score without an agreed product decision.
