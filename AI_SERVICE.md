# AI Risk Explanation Service (Member 3)

## Purpose

`server/aiService.js` adds an optional Gemini explanation layer around the existing deterministic `assessSupplier()` result (`server/risk.js`). The rule engine remains authoritative: this service never calculates or modifies the numeric score, risk band, or procurement recommendation, and never approves or rejects a supplier.

## Export and call contract

```js
import { generateRiskExplanation } from "./aiService.js";

const explanation = await generateRiskExplanation(supplier, assessment, options);
```

Arguments:
- `supplier`: supplier record; only `name` and `category` are used as context (contact details and PII such as `email`, `phone`, `contactName`, and `registrationNumber` are not sent to Gemini).
- `assessment`: deterministic result returned by `assessSupplier(supplier)` or `enrich(supplier)`:
  - `score`: finite number in the range `0` to `100` (rejects `null`, `undefined`, booleans, empty/whitespace strings, `NaN`, `Infinity`, `< 0`, and `> 100` with `TypeError`).
  - `risk`: strictly `"Low"`, `"Medium"`, or `"High"` (rejects other values with `TypeError`).
  - `reasons`: optional array of `{ severity, text }` objects; malformed entries or items without non-empty `text` are ignored, and up to 7 valid reasons are retained (matching the maximum of 7 reasons emitted by `server/risk.js`).
  - `recommendation`: deterministic procurement recommendation; preserved when non-empty, or replaced with a risk-band-appropriate default (never `"Not provided"`).
- `options` (optional): `{ apiKey?, model?, fetchImpl?, timeoutMs? }`. Invalid `timeoutMs` values (non-finite, `<= 0`, booleans, empty strings, or non-numeric values) safely fall back to `8000` ms.

Returns:

```js
{
  explanation: string,
  keyFactors: string[],
  recommendedAction: string,
  source: "gemini" | "rules-fallback",
  model: string | null
}
```

The `recommendedAction` field always comes from the deterministic assessment (or its safe risk-band default when missing), even if Gemini suggests a different action. Empty or whitespace-only `keyFactors` returned by Gemini are removed, results are capped at 7 items, and grounded fallback factors from the deterministic assessment are used if no usable AI factors remain.

Do not rename the response fields (`explanation`, `keyFactors`, `recommendedAction`, `source`, `model`) without explicit agreement from Member 1 and Member 2.

## Outstanding team contract decision

`hackathon_docs/MASTER_HACKATHON_PLAN.md` (Section 7, M3) mentions `{ summary, key_risks[], recommended_actions[], limitations }`, whereas `server/aiService.js` preserves the `{ explanation, keyFactors, recommendedAction, source, model }` contract. Before frontend/backend integration is finalized, Member 1, Member 2, and Member 3 should confirm this exact response shape in `hackathon_docs/CONFLICT_FREE_WORK_LOG.md` so the API route and UI panel use identical field names.

## Configuration

Set these in the backend `.env` (and document variable names in `.env.example` via Member 1; never commit a real key and never expose it via `VITE_*`):

```env
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.5-flash
```

No additional npm packages are required; `server/aiService.js` uses Node's built-in `fetch` and `node:test` for unit tests.

## Failure & fallback behaviour

`extractJson` parses ordinary JSON objects, JSON wrapped in markdown code fences, and JSON objects embedded in surrounding explanatory text, while rejecting arrays, primitives, and malformed JSON.

If `GEMINI_API_KEY` is missing or whitespace-only, `fetch` is unavailable, the request times out, a network or HTTP error occurs, or the provider returns an empty, unparseable, or invalid response (such as missing `explanation`), the service returns a deterministic explanation with `source: "rules-fallback"` and `model: null`. The supplier workflow therefore remains usable without Gemini availability.

## Integration contract for Member 1

> **Ownership note:** This section is an integration contract for **Member 1** (sole owner of `server/index.js` and `.env.example`), not permission for Member 3 to modify `server/index.js`.

Recommended endpoint in `server/index.js`:

`POST /api/suppliers/:id/ai-explanation`

Requirements:
1. Require authentication using the existing `auth` middleware.
2. Retrieve the supplier row from SQLite (`SELECT * FROM suppliers WHERE id=?`); return `404` if not found.
3. Obtain the deterministic enriched assessment via `enrich(supplier)`.
4. Call `await generateRiskExplanation(supplier, assessment)`.
5. Return the AI explanation without modifying or overriding the deterministic assessment (`score`, `risk`, `reasons`, `recommendation`).

Example handler for Member 1:

```js
import { generateRiskExplanation } from "./aiService.js";

app.post("/api/suppliers/:id/ai-explanation", auth, async (req, res) => {
  const supplier = db.prepare("SELECT * FROM suppliers WHERE id=?").get(req.params.id);
  if (!supplier) return res.status(404).json({ error: "Supplier not found." });

  const assessment = enrich(supplier);
  const ai = await generateRiskExplanation(supplier, assessment);

  res.json({
    supplierId: supplier.id,
    ...ai,
  });
});
```

Do not call Gemini from inside a synchronous SQLite transaction, and do not fail the endpoint if Gemini is unavailable (`generateRiskExplanation` handles provider failures and returns `rules-fallback`).

## Tests

Run from the repository root (`E:\Projects\supplyguard-ai`):

```bash
node --check server/aiService.js
node --test server/tests/aiService.test.js
```
