# SupplyGuard — Intelligent Supplier Due Diligence

A hackathon-ready full-stack demo based on the supplied problem statement.

## Features
- Role-based sign-in (administrator and procurement manager)
- Supplier registration and assessment inputs
- Automatic, explainable Low / Medium / High risk classification
- Mandatory-document risk flag
- Approve, reject, or request documents workflow
- Dashboard metrics, risk distribution, search and filters
- SQLite persistence and decision audit trail
- Seeded demo suppliers and accounts

## Requirements
- Node.js 18.18+ (Node 20 LTS recommended)
- npm

## Run locally
1. Extract this ZIP.
2. Open a terminal in the extracted `supplyguard-master` folder.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start frontend and backend:
   ```bash
   npm run dev
   ```
5. Open http://localhost:5173

The SQLite database is created automatically at `server/supplyguard.db` and seeded on first run.

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Administrator | admin@supplyguard.demo | demo1234 |
| Procurement manager | manager@supplyguard.demo | demo1234 |

## Risk model
The demo uses a transparent weighted rules engine (0–100):
- Missing GST, business licence, or required certifications: 10 points each (up to 30); any missing mandatory document forces High risk.
- Quality complaints: 8 points each, capped at 25.
- Delivery: 0 / 8 / 14 / 20 points based on delivery performance bands.
- Financial stability: Good 0, Moderate 8, Poor 15.
- Compliance: Compliant 0, Under review 5, Non-compliant 10.
- 0–29 Low, 30–59 Medium, 60–100 High.

These are configurable demo thresholds, not an industry or regulatory standard. Risk explanations are generated directly from the rule results; no external AI API is required.

## Important demo limitations
- Document verification is manually recorded as submitted/missing; no live GST portal, licence registry, or certification authority integration is included.
- Login is suitable for a local demonstration. Before deployment, set a strong `JWT_SECRET`, add rate limiting, secure cookies/HTTPS, password reset, audit controls and production-grade authorization.
- Seeded supplier information is fictional.

## Production build
```bash
npm run build
npm start
```
The API serves on port 4000. Vite is used for local frontend development; for production, deploy the generated `dist` folder with a static host or configure Express to serve it.

## Hackathon execution pack
For the five-person, five-hour sprint, see:
- `hackathon_docs/MASTER_HACKATHON_PLAN.md` — updated scope, verified baseline, roles, timeline, architecture and demo checklist.
- `hackathon_docs/TEAM_TASK_OWNERSHIP.md` — exclusive file ownership and handoff rules.
- `hackathon_docs/CONFLICT_FREE_WORK_LOG.md` — task, contract, blocker and integration log.
- `hackathon_docs/CONFLICT_FREE_WORK_LOG.csv` — editable work tracker for Excel/Google Sheets.

The execution plan intentionally keeps the existing React + Express + SQLite stack and treats Gemini and actual file upload as additions only after the mandatory workflow is stable.
