# Member 4 Integration Guide — SupplyGuard AI Document Upload Module

**Owner:** Yogesh (Member 4 – Document Upload Engineer)  
**Module Location:** `C:\Users\Yogish Gowda S\Downloads\document-upload`  
**Scope:** Self-contained module (zero modifications to teammates' files or `package.json`).

---

## 1. Module Contents

```text
document-upload/
├── server/
│   └── documentService.js          # Validation, magic-byte check, private storage, SQLite & Multer adapters
├── src/
│   └── components/
│       └── DocumentUpload.jsx      # Responsive React UI (drag & drop, progress, status badges, replace)
├── uploads/
│   └── .gitkeep                    # Private storage directory (must NOT be served via express.static)
├── tests/
│   └── documentService.test.js     # Isolated Node.js test suite
├── MEMBER4_INTEGRATION_GUIDE.md    # This integration contract
└── MEMBER4_TEST_REPORT.md          # Test execution report
```

---

## 2. Backend Integration Contract (For Member 1: `server/index.js` & `server/db.js`)

### 2.1 Dependencies & Storage Location
- `server/documentService.js` uses only Node.js built-in modules (`fs`, `fs/promises`, `path`, `crypto`) plus Member 1's existing `multer` and SQLite database handle (`sqlite3` or `better-sqlite3`).
- Member 1 should ensure `multer` is installed in the main SupplyGuard AI `package.json`.
- **CRITICAL:** Never expose `uploads/` through `express.static(...)`. All file downloads must pass through an authenticated endpoint.

### 2.2 Database Schema (`server/db.js`)
Call `documentStore.initSchema()` during DB startup, or execute `DOCUMENT_TABLE_SQL` exported by `documentService.js`:

```sql
CREATE TABLE IF NOT EXISTS supplier_documents (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('gst_certificate', 'business_licence', 'required_certifications')),
  original_name TEXT NOT NULL,
  stored_filename TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Uploaded' CHECK (status IN ('Missing', 'Uploaded', 'Verified')),
  uploaded_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(supplier_id, doc_type)
);
CREATE INDEX IF NOT EXISTS idx_supplier_documents_supplier_id ON supplier_documents (supplier_id);
```

### 2.3 Connecting `documentService.js` to Express (`server/index.js`)

```js
const path = require('path');
const multer = require('multer');
const {
  createSqliteDocumentStore,
  createDocumentService,
  createMulterUploadMiddleware,
  mapErrorToHttpResponse,
} = require('./documentService'); // Adjust relative path if kept outside server/

const documentStore = createSqliteDocumentStore(db);

const documentService = createDocumentService({
  store: documentStore,
  storageDir: path.resolve(__dirname, '../uploads'), // Private folder outside public/
  logger: (event, meta) => console.info(`[${event}]`, meta), // Metadata only
});

const uploadSingleDocument = createMulterUploadMiddleware(multer);

// GET /api/suppliers/:id/documents — Returns array of contract objects
app.get('/api/suppliers/:id/documents', requireAuth, requireSupplierAccess, async (req, res) => {
  try {
    const documents = await documentService.getSupplierDocuments(req.params.id);
    res.json(documents);
  } catch (err) {
    const mapped = mapErrorToHttpResponse(err);
    res.status(mapped.statusCode).json(mapped.body);
  }
});

// POST /api/suppliers/:id/documents — Returns HTTP 201 and document metadata
app.post('/api/suppliers/:id/documents', requireAuth, requireSupplierAccess, (req, res) => {
  uploadSingleDocument(req, res, async (uploadErr) => {
    if (uploadErr) {
      const mapped = mapErrorToHttpResponse(uploadErr);
      return res.status(mapped.statusCode).json(mapped.body);
    }
    try {
      const uploadedDoc = await documentService.uploadDocument({
        supplierId: req.params.id,
        docType: req.body?.docType ?? req.body?.documentType,
        file: req.file,
        uploadedBy: req.user?.id || req.user?.email || null,
        replace: req.body?.replace,
      });
      return res.status(201).json(uploadedDoc);
    } catch (err) {
      const mapped = mapErrorToHttpResponse(err);
      return res.status(mapped.statusCode).json(mapped.body);
    }
  });
});

// GET /api/suppliers/:id/documents/:documentId/download — Authorized stream download
app.get(
  '/api/suppliers/:id/documents/:documentId/download',
  requireAuth,
  requireSupplierAccess,
  async (req, res) => {
    try {
      const { document, createReadStream } = await documentService.getAuthorizedDocumentDownload({
        supplierId: req.params.id,
        documentId: req.params.documentId,
      });
      res.setHeader('Content-Type', document.mimeType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${encodeURIComponent(document.originalName)}"`
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      createReadStream().pipe(res);
    } catch (err) {
      const mapped = mapErrorToHttpResponse(err);
      res.status(mapped.statusCode).json(mapped.body);
    }
  }
);

// PATCH /api/suppliers/:id/documents/:documentId/status — Reviewer/Admin ONLY
app.patch(
  '/api/suppliers/:id/documents/:documentId/status',
  requireAuth,
  requireReviewerRole,
  async (req, res) => {
    try {
      const updated = await documentService.updateDocumentStatus({
        supplierId: req.params.id,
        documentId: req.params.documentId,
        status: req.body?.status, // 'Uploaded' | 'Verified'
      });
      res.json(updated);
    } catch (err) {
      const mapped = mapErrorToHttpResponse(err);
      res.status(mapped.statusCode).json(mapped.body);
    }
  }
);

// Initialize schema BEFORE accepting HTTP traffic
async function startServer() {
  try {
    await documentStore.initSchema();
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
      console.info(`SupplyGuard AI server listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to initialize supplier_documents schema:', err.message);
    process.exit(1);
  }
}

startServer();
```

### 2.4 API Endpoint Contract

#### A. `GET /api/suppliers/:id/documents`
- **Auth:** Required (`requireAuth` + `requireSupplierAccess`).
- **Response (`200 OK`):** Returns an array of objects:
```json
[
  {
    "id": "b19d2b2e-...",
    "supplierId": "SUP-101",
    "docType": "gst_certificate",
    "docLabel": "GST Registration Certificate",
    "originalName": "gst-2026.pdf",
    "mimeType": "application/pdf",
    "sizeBytes": 245120,
    "status": "Uploaded",
    "uploadedBy": "user-42",
    "createdAt": "2026-12-15T07:00:00.000Z",
    "updatedAt": "2026-12-15T07:00:00.000Z"
  },
  {
    "id": null,
    "supplierId": "SUP-101",
    "docType": "business_licence",
    "docLabel": "Business Licence",
    "originalName": null,
    "mimeType": null,
    "sizeBytes": null,
    "status": "Missing",
    "uploadedBy": null,
    "createdAt": null,
    "updatedAt": null
  }
]
```
- Never exposes `storedFilename` or server filesystem paths.

#### B. `POST /api/suppliers/:id/documents`
- **Auth:** Required (`requireAuth` + `requireSupplierAccess`).
- **Content-Type:** `multipart/form-data`
- **Form Fields:**
  - `document` *(or `file`)* — `.pdf`, `.jpg`, `.jpeg`, or `.png`, max 5 MB.
  - `docType` — `'gst_certificate' | 'business_licence' | 'required_certifications'` (also normalizes `'business_license'`, `'gst'`, etc.).
  - `replace` *(optional)* — `'true'` to replace an existing document (resets status to `'Uploaded'`). Omitting or `'false'` returns `409 DUPLICATE_DOCUMENT` if a file already exists in that slot.
- **Success Response (`201 Created`):**
```json
{
  "id": "e6f2c762-...",
  "supplierId": "SUP-101",
  "docType": "gst_certificate",
  "docLabel": "GST Registration Certificate",
  "originalName": "gst-2026.pdf",
  "mimeType": "application/pdf",
  "sizeBytes": 245120,
  "status": "Uploaded",
  "uploadedBy": "user-42",
  "createdAt": "2026-12-15T07:05:00.000Z",
  "updatedAt": "2026-12-15T07:05:00.000Z",
  "replaced": false
}
```
- **Error Responses:** `400` (`MISSING_SUPPLIER_ID`, `INVALID_SUPPLIER_ID`, `INVALID_DOCUMENT_TYPE`, `MISSING_FILE`, `UNSUPPORTED_FILE_TYPE`, `INVALID_FILE_CONTENT`, `FILE_SIGNATURE_MISMATCH`, `EMPTY_FILE`), `401/403` (auth middleware), `409` (`DUPLICATE_DOCUMENT`), `413` (`FILE_TOO_LARGE`).

---

## 3. Frontend Integration Contract (For Member 2 — Bharat: `src/main.jsx`)

### 3.1 Importing `DocumentUpload.jsx`
Copy `src/components/DocumentUpload.jsx` into the main project's `src/components/DocumentUpload.jsx` and import it:

```jsx
import React, { useState } from 'react';
import DocumentUpload from './components/DocumentUpload.jsx';
```

### 3.2 Component Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `supplierId` | `string` | *(required)* | Active supplier ID passed from the selected supplier view. |
| `supplierName` | `string` | `''` | Optional display name shown in the header. |
| `apiBaseUrl` | `string` | `'/api'` | Base API URL (e.g. `'http://localhost:5000/api'` or Vite proxy `'/api'`). |
| `authToken` | `string \| null` | `null` | Optional Bearer token sent in `Authorization` header. |
| `getAuthHeaders` | `() => Record<string, string>` | `null` | Optional function returning custom auth/CSRF headers. |
| `withCredentials` | `boolean` | `true` | Sends cookies/session credentials on `fetch` and `XMLHttpRequest`. |
| `refreshTrigger` | `number` | `0` | Increment this counter from parent to force a status refresh. |
| `initialDocuments` | `Array \| null` | `null` | Optional initial document array before first fetch resolves. |
| `onUploadSuccess` | `(payload) => void` | `null` | Called after upload/replace with `{ supplierId, docType, replaced, document }`. |
| `onDocumentsLoaded` | `(payload) => void` | `null` | Called after loading checklist with `{ supplierId, summary, documents }`. |
| `onStatusChange` | `(payload) => void` | `null` | Alias callback fired alongside `onDocumentsLoaded` when checklist updates. |
| `onError` | `(error) => void` | `null` | Called on load or upload errors. |

### 3.3 Usage Example for Bharat

```jsx
function SupplierDetails({ selectedSupplier, authToken, onRefreshSupplierRisk }) {
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  return (
    <DocumentUpload
      supplierId={selectedSupplier?.id}
      supplierName={selectedSupplier?.name}
      apiBaseUrl="/api"
      authToken={authToken}
      refreshTrigger={refreshTrigger}
      onUploadSuccess={() => {
        // DocumentUpload refreshes its own checklist automatically.
        // Notify parent dashboard / risk engine to refresh supplier risk score:
        onRefreshSupplierRisk?.(selectedSupplier.id);
      }}
      onStatusChange={({ summary }) => {
        console.log('Document checklist summary:', summary);
      }}
    />
  );
}
```
