# SUPPLYGUARD AI — 5-HOUR HACKATHON MASTER PLAN

## 1. Mission
Build a reliable, demonstrable supplier due-diligence application in five hours. Prioritise every mandatory requirement in the problem statement, a transparent risk engine, a useful AI explanation, and a complete end-to-end demonstration.

**Do not rebuild the application.** The supplied project already uses React + Vite, Express, SQLite, JWT and bcrypt. Keep that stack for this sprint. Do not migrate to FastAPI/PostgreSQL during the hackathon.

## 2. Verified baseline from the supplied project ZIP
The supplied source currently includes:
- React/Vite single-page application (`src/main.jsx`, `src/style.css`)
- Express API (`server/index.js`)
- SQLite schema, seed data and database helpers (`server/db.js`)
- Weighted risk engine (`server/risk.js`)
- Login with administrator and procurement-manager demo accounts
- Supplier registration and assessment inputs
- Automatic Low/Medium/High risk classification and rule-derived explanations
- Decision workflow: Approve, Reject, Documents requested
- Dashboard metrics, supplier search/filtering and decision history

The supplied source does **not** currently implement:
- Actual supplier document file upload/storage
- Gemini/LLM integration
- OCR or automated document extraction
- Supplier comparison UI

The current document fields are submission-status flags, not uploaded files. The existing risk engine is deterministic; its thresholds are demo rules, not an industry or regulatory standard. Preserve this distinction in the demo.

## 3. Scope: build in this order

### P0 — Must work
1. Login and role-protected application access.
2. Supplier registration and listing.
3. Assessment inputs and deterministic risk score.
4. Missing mandatory document / critical compliance override.
5. Explainable risk reasons.
6. Approve / Reject / Request Documents workflow.
7. Dashboard, search and filters.
8. A stable end-to-end demo with seeded fictional suppliers.

### P1 — Add if P0 is stable
9. Gemini-generated explanation and actionable recommendations based only on the already-calculated score and evidence.
10. Actual document upload with safe file validation and private/local storage.
11. Supplier comparison view.

### P2 — Only if time remains
12. OCR / document text extraction.
13. Advanced charts, notifications, export and external registry checks.

Do not start P1 until all P0 checks pass. Do not attempt live GST or certification-authority verification in this five-hour sprint.

## 4. Architecture and stack freeze
- Frontend: React 18 + Vite
- Backend: Node.js + Express
- Database: SQLite (`better-sqlite3`)
- Authentication: existing JWT + bcryptjs
- AI: Gemini API through a server-side service module (optional P1)
- Uploads: Express upload middleware and private server-side storage (optional P1)

No framework/database migration. No secrets in source control. Use `.env` and update `.env.example` with variable names only.

## 5. Risk engine contract
The existing risk engine is in `server/risk.js`. Member 5 owns that file.

Existing model from the supplied README:
- Missing GST, business licence or required certifications: 10 points each, up to 30; any missing mandatory document forces High risk.
- Quality complaints: 8 points each, capped at 25.
- Delivery: 0 / 8 / 14 / 20 points by performance bands.
- Financial stability: Good 0, Moderate 8, Poor 15.
- Compliance: Compliant 0, Under review 5, Non-compliant 10.
- 0–29 Low, 30–59 Medium, 60–100 High.

These are demo thresholds and should be labelled configurable. Do not silently change weights during the sprint. Any changes must be documented and covered by tests. A mandatory missing-document or critical compliance flag must never be neutralised by a good score.

Required risk result shape (keep existing fields compatible):
- `score`: integer 0–100
- `risk`: `Low` | `Medium` | `High`
- `reasons`: array of evidence-based reason objects/text
- `recommendation`: concise next action

AI may explain or summarise this result. AI must not calculate or override the authoritative score/classification or approve a supplier.

## 6. Five-person ownership — one owner per shared file

| Member | Role | Exclusive existing-file ownership | New files they may create |
|---|---|---|---|
| M1 | Backend lead / integration | `server/index.js`, `server/db.js`, `package.json`, `.env.example` | route wiring, migrations/schema updates, integration tests |
| M2 | Frontend / UX | `src/main.jsx`, `src/style.css` | frontend components only if coordinated with M1 |
| M3 | AI integration | No edits to shared existing files | `server/aiService.js`, AI service tests, AI prompt/schema docs |
| M4 | Document upload | No edits to `server/index.js`, `server/db.js`, `src/main.jsx`, `src/style.css` | `server/documentService.js`, upload validation/storage module, isolated `src/components/DocumentUpload.jsx` |
| M5 | Risk engine / QA | `server/risk.js` | risk tests, test scenarios, demo dataset and QA checklist |

**Important:** M1 is the only person who edits `server/index.js` and `server/db.js`. M2 is the only person who edits `src/main.jsx` and `src/style.css`. M5 is the only person who edits `server/risk.js`. M3 and M4 work in separate new modules and provide integration instructions. This is the main conflict-prevention rule.

If a new component must be mounted in `src/main.jsx`, M2 performs that integration after receiving the component; M4 must not edit `main.jsx`.

## 7. Detailed member work packages

### M1 — Backend lead and integrator
**Goal:** keep the app running and integrate the other modules.
- First 20 min: run baseline; record existing failures; check `.env` and demo login.
- Own all API route wiring in `server/index.js`.
- Own DB schema changes and persistence in `server/db.js`.
- Add/adjust API routes only after receiving a stable interface from M3/M4.
- Enforce authentication and role checks on every write route.
- Integrate service modules without copying their logic into route handlers.
- Run server smoke tests and final end-to-end workflow.
**Must not:** rewrite the risk algorithm or redesign the frontend.
**Deliver:** running API, integrated endpoints, clean startup and health check.

### M2 — Frontend and UX
**Goal:** make the existing workflow easy to understand and impressive to demonstrate.
- Inspect existing dashboard, supplier list and supplier detail before changing anything.
- Improve the supplier detail risk breakdown and visual hierarchy.
- Add an obvious “Run / View Risk Assessment” path if needed.
- Add AI explanation/recommendations panel using the API contract from M1/M3.
- Add document upload component supplied by M4; M2 mounts it in `main.jsx`.
- Add comparison UI only after P0 and only if time remains.
- Ensure loading, empty, error and success states.
**Must not:** edit backend files or change API payload names without agreement.
**Deliver:** polished, responsive and functional frontend.

### M3 — AI engineer
**Goal:** add real AI value without making the core app dependent on an LLM.
- Create only `server/aiService.js` plus isolated tests/docs.
- Read Gemini key from environment; never expose it to Vite/browser code.
- Input only the supplier facts, calculated score, risk level and risk reasons.
- Ask for structured JSON: `summary`, `key_risks[]`, `recommended_actions[]`, `limitations`.
- Validate model output; handle malformed JSON, timeout, quota and network errors.
- Do not send unnecessary personal/contact data to the model.
- Provide a clear fallback: existing deterministic reasons/recommendation remain visible.
- Give M1 the exact exported function name, arguments, return schema and required env variable.
**Must not:** edit `server/index.js`, `.env`, `package.json` or frontend files. Request M1 to add dependencies/env wiring if required.
**Deliver:** isolated AI service and tested fallback behaviour.

### M4 — Document upload engineer
**Goal:** implement safe, demonstrable file upload as a focused extension.
- Create only isolated upload/service files, e.g. `server/documentService.js` and `src/components/DocumentUpload.jsx`.
- Restrict extensions/MIME types and maximum size; do not trust filename or client MIME alone.
- Generate server-side random filenames; prevent path traversal.
- Store uploads outside public/static folders; never return a public file-system path.
- Associate uploaded file metadata with supplier and document type through an interface agreed with M1.
- Status must distinguish `Uploaded` from `Verified`; upload does not prove authenticity.
- Give M1 route/schema integration instructions; give M2 component props and callback contract.
**Must not:** edit `server/index.js`, `server/db.js`, `src/main.jsx` or `src/style.css`.
**Deliver:** isolated upload service/component, safe validation and integration notes.
**Fallback if time is short:** implement metadata/status and safe upload only; skip OCR.

### M5 — Risk engine and QA
**Goal:** protect the core scoring logic and make the demo reliable.
- Own `server/risk.js`; preserve existing exported interface unless M1 agrees otherwise.
- Create test cases for Low, Medium and High risk.
- Test each missing mandatory document independently.
- Test score boundaries 29/30 and 59/60.
- Test complaint cap, delivery bands, financial and compliance cases.
- Test critical override and ensure high-risk supplier cannot be approved if current workflow blocks it.
- Prepare three fictional supplier records (Low/Medium/High) with obvious evidence.
- Run full manual QA and maintain bug log; report issues with reproduction steps.
- Prepare a 2-minute demo narrative and judge-facing explanation.
**Must not:** edit `server/index.js` or frontend files.
**Deliver:** stable scoring, test evidence, demo data and QA checklist.

## 8. Five-hour timeline
All times are elapsed from the team’s actual start time.

| Elapsed time | Team action | Gate / output |
|---|---|---|
| 00:00–00:20 | All run baseline; M1 confirms app works; agree API contracts | Baseline recorded; no one edits another owner’s files |
| 00:20–01:20 | Parallel P0 fixes and isolated P1 modules | Existing workflow stable; AI/upload modules in progress |
| 01:20–02:00 | Finish risk tests, AI service and upload component | Feature freeze for isolated modules |
| 02:00–02:40 | M1 integrates; M2 mounts components; M5 regression tests | End-to-end integrated build |
| 02:40–03:30 | P0/P1 bug fixing only | No new feature unless all critical tests pass |
| 03:30–04:10 | Final UI polish, demo data, README and slides | Release candidate |
| 04:10–04:40 | Rehearse full demo twice; test fallback paths | Demo-ready build |
| 04:40–05:00 | Freeze code, backup ZIP, final presentation | No risky code changes |

## 9. Conflict-free Git workflow
### Preferred: five separate laptops
- M1 creates/maintains `main`.
- Each member creates one branch: `feat/member-1-backend`, `feat/member-2-frontend`, `feat/member-3-ai`, `feat/member-4-documents`, `feat/member-5-risk-qa`.
- Members commit only their owned files/new modules.
- Push branches early; do not all push directly to `main`.
- M1 merges one branch at a time after reviewing changed-file list.
- Before merging, run `git diff --check` and relevant tests/build.
- If a branch changes a file outside its ownership, stop and coordinate before merging.
- Never resolve the same conflict independently in two copies. M1 is the merge coordinator.

### If everyone uses one laptop
- Use one working tree and one integration branch.
- Only the file owner edits their assigned files.
- Do not create parallel Git branches in the same working directory.
- Members hand off changes one module at a time; M1 commits integration checkpoints.

### Required commands (Windows CMD)
```bat
git status --short --branch
git switch -c feat/member-1-backend
git add server/index.js server/db.js package.json .env.example
git diff --cached --check
git commit -m "feat: integrate backend routes and persistence"
git push -u origin feat/member-1-backend
```
Each member must replace the branch name and `git add` paths with their own assigned paths. Never `git add .` during parallel work; it can accidentally include another member’s unfinished files or secrets.

## 10. API and integration contract
- M1 owns endpoint names, request validation, auth middleware and DB persistence.
- M3 supplies an exported AI service function; M1 calls it from a protected route.
- M4 supplies upload middleware/service and a standalone UI component; M1 wires routes and M2 mounts the component.
- M5 preserves the risk engine result shape; M1 calls it from supplier create/update/assessment flow.
- Do not rename existing fields without a team-wide agreement and a single coordinated commit.
- Any contract change must be posted in the shared work log before implementation.

## 11. Definition of done
A feature is done only when:
- It works in the running application.
- It has input/error handling.
- It respects role permissions.
- It persists correctly where applicable.
- It has been tested by someone other than its author.
- It does not break the complete demo flow.

### Final smoke-test checklist
1. Start app with `npm install` (if needed) and `npm run dev`.
2. Login as admin and procurement manager.
3. Register a Low-risk supplier.
4. Register a Medium-risk supplier.
5. Register a supplier missing a mandatory document; confirm High-risk override.
6. Search and filter by risk/status/category if implemented.
7. Open supplier detail and inspect reasons.
8. Test AI explanation; then test with AI unavailable and verify fallback.
9. Upload a document if implemented; confirm `Uploaded` is not shown as `Verified`.
10. Request documents, reject a supplier and approve an eligible Low/Medium supplier.
11. Confirm dashboard counts and decision history update.
12. Run `npm run build`; check `git diff --check`; verify no secrets or database/upload artifacts are committed.

## 12. Demo honesty
Use fictional supplier data. State that risk weights are configurable demo rules. Do not claim official GST, licence, certification or financial verification unless a real authoritative integration exists. Do not claim uploaded files are authentic merely because they were uploaded or analysed by AI.
