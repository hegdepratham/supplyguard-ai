# TEAM TASK OWNERSHIP & HANDOFF SHEET

## Shared-file ownership (no simultaneous editing)

| File / area | Sole editor | Everyone else |
|---|---|---|
| `server/index.js` | M1 | Submit route requirements to M1 |
| `server/db.js` | M1 | Submit schema requirements to M1 |
| `package.json`, `.env.example` | M1 | Request dependency/env additions |
| `src/main.jsx`, `src/style.css` | M2 | Supply isolated components/API needs |
| `server/aiService.js` (new) | M3 | M1 calls exported function; no direct edits |
| `server/documentService.js` (new) | M4 | M1 calls exported functions; no direct edits |
| `src/components/DocumentUpload.jsx` (new) | M4 | M2 mounts component; do not edit parent |
| `server/risk.js` | M5 | Submit scoring change requests to M5 |
| `tests/*` (new) | M5 coordinates; each module author owns own tests | Do not overwrite another test |

## Required handoff format
Every member must hand over:
1. Files created/modified.
2. Exported function/component names.
3. Input and output shape.
4. Environment variables/dependencies needed.
5. How to test it.
6. Known limitations or unfinished work.

## Integration order
1. M5 confirms risk function contract.
2. M3 and M4 finish isolated modules and document their contracts.
3. M1 wires backend routes and DB changes.
4. M2 mounts UI components and connects API calls.
5. M5 runs regression tests; M1 creates release candidate.

## Stop-and-coordinate rules
- Do not edit a file owned by another member.
- Do not rename API fields, DB columns, routes or exported functions without agreement.
- Do not install packages independently; request M1 to update package files.
- Do not commit `.env`, SQLite DB, uploaded documents, `node_modules` or build output.
- If a change crosses ownership boundaries, record it in the log and let the owner make the edit.
