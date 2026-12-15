# SupplyGuard — Final QA Checklist (M5)

**Verified Backend & Build Baseline (`HEAD: 8b247ef`, Node `v20.20.2`):**
- `npm test`: **61/61 passing** (`16` AI service tests, `1` API integration suite + `8` HTTP/SQLite subtests, `13` M4 document service tests, `23` M5 risk-engine tests — `0` failed, `0` skipped).
- `npm run build`: **Succeeded** (`vite v6.4.6` built `dist/index.html`, CSS, and JS bundles in `2.98s`).

---

## 1. Completed Backend, Engine & Database QA (Automated / Runtime Verified)

- [x] **Login & authentication:** `POST /api/login` case-insensitive/trimmed email lookup, password verification, invalid/non-string password rejection (`401`), JWT protection on `/api/*` (`401`), `/api/me` for `admin` and `manager` roles (`server/tests/api.test.js`).
- [x] **Supplier registration:** `POST /api/suppliers` validation (required fields, strict types, SQLite persistence, initial `Pending` status) (`server/tests/api.test.js`).
- [x] **Document submission flags:** Strict boolean parsing (`"false"`/`"0"`/`"true"`/`"1"`, rejecting `"maybe"`) on API routes and raw SQLite `0`/`1`/`'0'`/`'1'` handling across `gstSubmitted`, `licenceSubmitted`, and `certificationsSubmitted` (`tests/risk.test.js`, `server/tests/api.test.js`).
- [x] **Document upload & verification API (M4 + M1):** `GET/POST /api/suppliers/:id/documents`, authenticated `GET .../download`, `PATCH .../status` (`Uploaded` vs `Verified`), magic-byte & 5 MB limits, duplicate `409` guard + `replace=true` lifecycle, and private `uploads/` storage (`server/tests/documentService.test.js`, `server/tests/api.test.js`).
- [x] **Risk scoring & explanations:** Weights, complaint cap (`25`), delivery bands, financial/compliance weights, `100` score cap, and structured `{ score, risk, reasons, recommendation }` output (`tests/risk.test.js`).
- [x] **Low / Medium / High classifications:** Exact boundary tests (`29`/`30` and `59`/`60`), missing mandatory document High-risk override, and all three demo suppliers verified via `server/risk.js` (`tests/risk.test.js`, `tests/DEMO_SUPPLIERS.md`).
- [x] **Search & filtering (API):** `GET /api/suppliers?q=...&risk=...&status=...&category=...` verified against seeded data (`server/tests/api.test.js`).
- [x] **Approval & rejection (API):** Low-risk approval (`200`), Medium-risk approval (`200`), and rejection (`200`, `status: "Rejected"`) (`server/tests/api.test.js`).
- [x] **Requesting missing documents (API):** `POST /api/suppliers/:id/decision` with `"Documents requested"` and text note (`200`) (`server/tests/api.test.js`).
- [x] **High-risk approval blocking (API):** Blocked with HTTP `400`; `PATCH` degrading an `Approved` supplier to `High` risk automatically resets `status` to `Pending` and writes an audit entry (`server/tests/api.test.js`).
- [x] **Audit history (API + DB):** Seeded approvals and workflow decisions recorded in `decisions` and returned by `GET /api/suppliers/:id/decisions`; invalid notes (`400`) leave supplier status and audit log unchanged (`server/tests/api.test.js`).
- [x] **Dashboard counts (API):** `GET /api/dashboard` returns `total`, `approved`, `pending`, `highRisk`, and `riskCounts` (`server/tests/api.test.js`).
- [x] **AI explanation behavior (Service + API):** `POST /api/suppliers/:id/ai-explanation` returns `rules-fallback` when `GEMINI_API_KEY` is absent; Gemini output validation, timeout/malformed-JSON fallback, and non-override of deterministic `score`/`risk`/`recommendedAction` verified (`server/tests/aiService.test.js`, `server/tests/api.test.js`).
- [x] **Error handling (API & Risk Engine):** `400` for malformed JSON, invalid IDs/payloads, `404` for unknown supplier or `/api/*` route, and `High`-risk manual-review fallback for malformed risk inputs (`tests/risk.test.js`, `server/tests/api.test.js`).

---

## 2. Pending M2 Frontend Integration & Manual Browser Verification

**Status:** **Frontend integration is NOT yet complete.** `src/main.jsx` remains on the initial baseline (`ea118cf`), and no browser/E2E UI runner was executed.

### Pending M2 Frontend Integration (`src/main.jsx` / `src/components/DocumentUpload.jsx`)
- [ ] **Mount M4 document upload component:** Mount `src/components/DocumentUpload.jsx` in `SupplierDetail` and wire document download (`GET .../download`) and reviewer verification (`PATCH .../status`) UI controls if included in demo scope.
- [ ] **Mount M3 AI explanation panel:** Connect `SupplierDetail` to `POST /api/suppliers/:id/ai-explanation` and display grounded `explanation`, `keyFactors`, `recommendedAction`, and `source`.
- [ ] **Fix `Edit assessment` handler:** Update `SupplierModal` submit in `src/main.jsx` to call `PATCH /api/suppliers/:id` when editing an existing supplier instead of `POST /api/suppliers`.
- [ ] **Fix audit history refresh & note display:** Re-fetch `/api/suppliers/:id/decisions` when `s.status` changes and render `h.note` in the `Decision history` list.

### Pending Manual Browser Walkthrough (`npm run dev` or `npm start` serving `dist/`)
- [ ] **UI login & role switch:** Sign in via the login form as `admin@supplyguard.demo` and `manager@supplyguard.demo` (`demo1234`); verify logout and session persistence.
- [ ] **UI registration flow:** Register the three demo suppliers (`Kaveri Precision Engineering`, `Deccan Polymer Works`, `Vindhya Industrial Metals`) via **Add supplier** and confirm displayed scores (`0`, `32`, `90`), risk badges (`Low`, `Medium`, `High`), and reasons match `tests/DEMO_SUPPLIERS.md`.
- [ ] **UI search & filtering:** Test search input, Risk dropdown (`Low`/`Medium`/`High`), and Status dropdown (`Pending`/`Approved`/`Rejected`/`Documents requested`) in the Supplier directory (note: UI does not have a category dropdown filter).
- [ ] **UI High-risk approval button block:** Open `Vindhya Industrial Metals` and verify **Approve supplier** is disabled with the tooltip `"Resolve high-risk flags before approval"`.
- [ ] **UI decision actions & dashboard sync:** Click **Approve supplier** (on Supplier A), **Request documents** (on Supplier B), and **Reject supplier** (on Supplier C), then verify Overview metric cards and Risk Distribution donut chart update.
- [ ] **Live Gemini check (if `GEMINI_API_KEY` is configured):** Verify `/api/suppliers/:id/ai-explanation` returns `source: "gemini"` with a real key and falls back cleanly when unset.
