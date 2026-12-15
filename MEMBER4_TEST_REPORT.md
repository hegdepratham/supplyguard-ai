# Member 4 Test Report — SupplyGuard AI Document Upload Module

**Owner:** Yogesh (Member 4 – Document Upload Engineer)  
**Module Location:** `C:\Users\Yogish Gowda S\Downloads\document-upload`  
**Test Suite:** `tests/documentService.test.js` (uses Node.js built-in `node:test` and `node:assert/strict`)

---

## 1. Test Execution Environment Check

1. Command attempted in workspace environment: `node -v; npm -v`
   - **Actual Result:** Failed (`node : The term 'node' is not recognized...`, `npm : The term 'npm' is not recognized...`).
2. `PATH` inspection showed `C:\Program Files\nodejs\` had no `node.exe`, and `AppData\Local\Author Software\nvm` was not accessible from the sandbox.

**Execution Summary:**
- **Executed Tests:** `0`
- **Status:** **Not Executed — Pending Node.js Runtime (>= 18)**
- No tests are claimed as passed without actual execution.

---

## 2. How to Run the Isolated Test Suite Locally

Once Node.js (v18+) is available in your terminal, run from `C:\Users\Yogish Gowda S\Downloads\document-upload`:

```bash
node --test tests/documentService.test.js
```

No `npm install` or external packages are required to run `tests/documentService.test.js`.

---

## 3. Defined Test Cases (`tests/documentService.test.js`)

| # | Scenario | What the Test Verifies | Current Status |
| --- | --- | --- | --- |
| 1 | Valid PDF upload | Accepts `%PDF-1.4` payload even when client MIME is spoofed (`application/octet-stream`), sets `status` to `Uploaded` (never `Verified`), returns contract fields (`id`, `supplierId`, `docType`, `originalName`, `mimeType`, `sizeBytes`, `status`, `uploadedBy`, `createdAt`), stores under UUID `.pdf` filename, omits `storedFilename` and server paths from response and logs. | Not Executed |
| 2 | Valid image upload & docType aliases | Accepts valid PNG (`89 50 4E 47 0D 0A 1A 0A`) and JPEG (`FF D8 FF E0`) uploads, normalizes `business_license` -> `business_licence`, records `Uploaded` status and detected MIME type. | Not Executed |
| 3 | Unsupported file rejection | Rejects `.exe`, `.txt`, `.svg`, and double-extension `gst.pdf.exe` with `400 UNSUPPORTED_FILE_TYPE`; confirms 0 files written to disk. | Not Executed |
| 4 | File exceeding 5 MB | Rejects `5 MB + 1 byte` payload with `413 FILE_TOO_LARGE`; verifies `mapErrorToHttpResponse` maps Multer `LIMIT_FILE_SIZE` to HTTP `413`. | Not Executed |
| 5 | Missing / invalid supplier ID | Rejects `undefined`, `null`, `""`, `"   "` (`MISSING_SUPPLIER_ID`) and traversal-like `"../admin"` (`INVALID_SUPPLIER_ID`). | Not Executed |
| 6 | Duplicate upload & replace | Blocks duplicate upload with `409 DUPLICATE_DOCUMENT` when `replace=false`; replaces file and removes prior file from disk when `replace=true`. | Not Executed |
| 7 | Invalid file content | Rejects `<script>` disguised as `.pdf` (`INVALID_FILE_CONTENT`), PNG bytes renamed to `.pdf` (`FILE_SIGNATURE_MISMATCH`), and 0-byte files (`EMPTY_FILE`). | Not Executed |
| 8 | Upload failure & path traversal | Verifies DB failure rolls back newly written disk file (0 orphan files left); verifies `resolveSafeStoragePath` blocks `../secret.pdf`. | Not Executed |
| 9 | GET array contract & Uploaded vs. Verified lifecycle | Verifies `getSupplierDocuments` returns an array of 3 contract objects (`Missing` initially), upload sets `Uploaded`, explicit `updateDocumentStatus` sets `Verified`, and replacing a `Verified` file resets status back to `Uploaded`. | Not Executed |
| 10 | `documentId` validation in status/delete | Rejects `undefined`, `null`, `""`, whitespace, and non-string `documentId` in `updateDocumentStatus()` and `deleteDocument()` with `400 MISSING_DOCUMENT_ID`. | Not Executed |
| 11 | Concurrent `replace=true` serialization | Fires overlapping `replace=true` uploads on the same `(supplierId, docType)` slot and confirms only 1 final file remains on disk (zero orphaned files). | Not Executed |
| 12 | Strengthened PDF signature check | Rejects minimal `%PDF-1` stub (`INVALID_FILE_CONTENT`) while accepting legitimate `%PDF-2.0` (and `%PDF-1.4`) files. | Not Executed |
| 13 | Authorized download & delete ownership | Confirms cross-supplier download fails (`404`), authorized download streams metadata cleanly, and `deleteDocument()` removes the disk file. | Not Executed |

---

## 4. Static Verification Checklist (Completed)

- [x] Folder moved cleanly to `C:\Users\Yogish Gowda S\Downloads\document-upload` and verified absent from `nexusdoc-ai`.
- [x] `nexusdoc-ai` project remains untouched (`git status --short` verified).
- [x] `GET /api/suppliers/:id/documents` contract returns array with `id`, `supplierId`, `docType`, `originalName`, `mimeType`, `sizeBytes`, `status`, `uploadedBy`, `createdAt` (never `storedFilename` or paths).
- [x] `POST /api/suppliers/:id/documents` contract accepts `document` (or `file`), returns HTTP `201`, sets `status: "Uploaded"`, never auto-verifies.
- [x] `DocumentUpload.jsx` consumes array `GET` responses, sends `docType` + `replace` + `document` via `FormData` + `XMLHttpRequest` progress, supports `authToken` / `getAuthHeaders` / `withCredentials`, and notifies parent via `onUploadSuccess`, `onDocumentsLoaded`, `onStatusChange`, `onError`.
