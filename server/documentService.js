'use strict';

import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * SupplyGuard AI â€” Member 4 (Document Upload Engineer)
 * Backend Document Upload Service
 *
 * Responsibilities:
 * - Validate supplier IDs, document types, file extensions, sizes (<= 5 MB), and magic bytes.
 * - Store validated files outside public static directories using random UUID filenames.
 * - Prevent path traversal, accidental overwrites, and exposure of server filesystem paths.
 * - Enforce status lifecycle ('Missing' | 'Uploaded' | 'Verified'), never auto-verifying uploads.
 * - Provide Multer middleware factory and SQLite store adapter for Member 1 integration.
 */

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const DOCUMENT_STATUS = Object.freeze({
  MISSING: 'Missing',
  UPLOADED: 'Uploaded',
  VERIFIED: 'Verified',
});

const DOCUMENT_TYPES = Object.freeze({
  GST_CERTIFICATE: 'gst_certificate',
  BUSINESS_LICENCE: 'business_licence',
  REQUIRED_CERTIFICATIONS: 'required_certifications',
});

const DOCUMENT_TYPE_METADATA = Object.freeze({
  [DOCUMENT_TYPES.GST_CERTIFICATE]: {
    type: DOCUMENT_TYPES.GST_CERTIFICATE,
    label: 'GST Registration Certificate',
    required: true,
  },
  [DOCUMENT_TYPES.BUSINESS_LICENCE]: {
    type: DOCUMENT_TYPES.BUSINESS_LICENCE,
    label: 'Business Licence',
    required: true,
  },
  [DOCUMENT_TYPES.REQUIRED_CERTIFICATIONS]: {
    type: DOCUMENT_TYPES.REQUIRED_CERTIFICATIONS,
    label: 'Required Certifications',
    required: true,
  },
});

const DOCUMENT_TYPE_ALIASES = Object.freeze({
  gst_certificate: DOCUMENT_TYPES.GST_CERTIFICATE,
  gst: DOCUMENT_TYPES.GST_CERTIFICATE,
  gst_registration_certificate: DOCUMENT_TYPES.GST_CERTIFICATE,
  business_licence: DOCUMENT_TYPES.BUSINESS_LICENCE,
  business_license: DOCUMENT_TYPES.BUSINESS_LICENCE,
  required_certifications: DOCUMENT_TYPES.REQUIRED_CERTIFICATIONS,
  required_certification: DOCUMENT_TYPES.REQUIRED_CERTIFICATIONS,
  certifications: DOCUMENT_TYPES.REQUIRED_CERTIFICATIONS,
});

const ALLOWED_EXTENSIONS = Object.freeze(['.pdf', '.jpg', '.jpeg', '.png']);

const EXTENSION_TO_CANONICAL = Object.freeze({
  '.pdf': { ext: '.pdf', format: 'pdf', mimeType: 'application/pdf' },
  '.jpg': { ext: '.jpg', format: 'jpeg', mimeType: 'image/jpeg' },
  '.jpeg': { ext: '.jpeg', format: 'jpeg', mimeType: 'image/jpeg' },
  '.png': { ext: '.png', format: 'png', mimeType: 'image/png' },
});

const SUPPLIER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const STORED_FILENAME_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|jpeg|png)$/i;

const DEFAULT_STORAGE_DIR = path.resolve(__dirname, '..', 'uploads');

const DOCUMENT_TABLE_SQL = `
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
`.trim();

/**
 * Custom operational error with HTTP status code and machine-readable code.
 */
class DocumentServiceError extends Error {
  constructor(message, { statusCode = 400, code = 'DOCUMENT_ERROR' } = {}) {
    super(message);
    this.name = 'DocumentServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Validate and normalize supplierId to prevent injection or traversal.
 */
function validateSupplierId(supplierId) {
  if (supplierId === undefined || supplierId === null) {
    throw new DocumentServiceError('Supplier ID is required.', {
      statusCode: 400,
      code: 'MISSING_SUPPLIER_ID',
    });
  }
  const normalized = String(supplierId).trim();
  if (!normalized) {
    throw new DocumentServiceError('Supplier ID is required.', {
      statusCode: 400,
      code: 'MISSING_SUPPLIER_ID',
    });
  }
  if (!SUPPLIER_ID_PATTERN.test(normalized)) {
    throw new DocumentServiceError(
      'Invalid Supplier ID format. Use 1-64 alphanumeric, hyphen, or underscore characters.',
      { statusCode: 400, code: 'INVALID_SUPPLIER_ID' }
    );
  }
  return normalized;
}

/**
 * Validate and normalize documentId.
 */
function validateDocumentId(documentId) {
  if (!documentId || typeof documentId !== 'string' || !documentId.trim()) {
    throw new DocumentServiceError('Document ID is required.', {
      statusCode: 400,
      code: 'MISSING_DOCUMENT_ID',
    });
  }
  return documentId.trim();
}

/**
 * Validate docType against the supported SupplyGuard AI document catalog.
 */
function validateDocumentType(docType) {
  if (docType === undefined || docType === null || String(docType).trim() === '') {
    throw new DocumentServiceError('Document type (docType) is required.', {
      statusCode: 400,
      code: 'MISSING_DOCUMENT_TYPE',
    });
  }
  const normalizedKey = String(docType).trim().toLowerCase().replace(/[\s-]+/g, '_');
  const canonical = DOCUMENT_TYPE_ALIASES[normalizedKey];
  if (!canonical || !Object.prototype.hasOwnProperty.call(DOCUMENT_TYPE_METADATA, canonical)) {
    throw new DocumentServiceError(
      `Unsupported document type. Allowed types: ${Object.values(DOCUMENT_TYPES).join(', ')}.`,
      { statusCode: 400, code: 'INVALID_DOCUMENT_TYPE' }
    );
  }
  return canonical;
}

/**
 * Sanitize client-provided original filename strictly for display metadata.
 * Never used for filesystem storage paths.
 */
function sanitizeOriginalFilename(originalFilename) {
  if (typeof originalFilename !== 'string' || !originalFilename.trim()) {
    throw new DocumentServiceError('Original filename is required.', {
      statusCode: 400,
      code: 'MISSING_FILENAME',
    });
  }
  if (originalFilename.includes('\0')) {
    throw new DocumentServiceError('Filename contains invalid null byte.', {
      statusCode: 400,
      code: 'INVALID_FILENAME',
    });
  }

  // Strip Windows and POSIX directory components.
  const base = path.win32.basename(path.posix.basename(originalFilename)).trim();
  if (!base || base === '.' || base === '..') {
    throw new DocumentServiceError('Invalid filename.', {
      statusCode: 400,
      code: 'INVALID_FILENAME',
    });
  }

  // Remove control characters and truncate overly long names.
  const cleaned = base.replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_');
  return cleaned.length > 180 ? cleaned.slice(0, 180) : cleaned;
}

/**
 * Extract and validate file extension from sanitized filename.
 * Rejects dangerous multi-extension patterns (e.g. "report.pdf.exe").
 */
function validateFileExtension(safeFilename) {
  const ext = path.extname(safeFilename).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new DocumentServiceError(
      'Unsupported file type. Only PDF, JPG, JPEG, and PNG files are allowed.',
      { statusCode: 400, code: 'UNSUPPORTED_FILE_TYPE' }
    );
  }
  return EXTENSION_TO_CANONICAL[ext];
}

/**
 * Inspect actual file header/magic bytes to detect true content format.
 * Never trusts client-provided MIME type.
 */
function detectFileSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return null;
  }

  // PDF: "%PDF-1.<digit>" or "%PDF-2.<digit>" (at least 8 bytes, e.g. %PDF-1.4, %PDF-2.0)
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d &&
    (buffer[5] === 0x31 || buffer[5] === 0x32) &&
    buffer[6] === 0x2e &&
    buffer[7] >= 0x30 &&
    buffer[7] <= 0x39
  ) {
    return 'pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG: FF D8 FF followed by a valid JPEG marker (0xC0..0xFE)
  if (
    buffer.length >= 4 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff &&
    buffer[3] >= 0xc0 &&
    buffer[3] <= 0xfe
  ) {
    return 'jpeg';
  }

  return null;
}

/**
 * Validate uploaded file buffer, size, extension, and actual magic-byte signature.
 */
function validateUploadedFile({ originalname, buffer, size }) {
  const safeOriginalFilename = sanitizeOriginalFilename(originalname);
  const expectedType = validateFileExtension(safeOriginalFilename);

  if (!Buffer.isBuffer(buffer)) {
    throw new DocumentServiceError('Uploaded file content is missing.', {
      statusCode: 400,
      code: 'MISSING_FILE_CONTENT',
    });
  }

  const actualSize = typeof size === 'number' && size > buffer.length ? size : buffer.length;
  if (buffer.length === 0 || actualSize === 0) {
    throw new DocumentServiceError('Uploaded file is empty.', {
      statusCode: 400,
      code: 'EMPTY_FILE',
    });
  }

  if (actualSize > MAX_FILE_SIZE_BYTES || buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new DocumentServiceError(
      'File size exceeds the maximum allowed limit of 5 MB.',
      { statusCode: 413, code: 'FILE_TOO_LARGE' }
    );
  }

  const detectedFormat = detectFileSignature(buffer);
  if (!detectedFormat) {
    throw new DocumentServiceError(
      'Invalid or potentially unsafe file content. File signature does not match a valid PDF, JPG, or PNG.',
      { statusCode: 400, code: 'INVALID_FILE_CONTENT' }
    );
  }

  if (detectedFormat !== expectedType.format) {
    throw new DocumentServiceError(
      'File extension does not match actual file content.',
      { statusCode: 400, code: 'FILE_SIGNATURE_MISMATCH' }
    );
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  return {
    safeOriginalFilename,
    ext: expectedType.ext,
    mimeType: expectedType.mimeType,
    fileSize: buffer.length,
    sha256,
  };
}

/**
 * Resolve a stored filename strictly inside the private storage root.
 * Blocks path traversal and invalid stored filenames.
 */
function resolveSafeStoragePath(storageDir, storedFilename) {
  if (typeof storedFilename !== 'string' || !STORED_FILENAME_PATTERN.test(storedFilename)) {
    throw new DocumentServiceError('Invalid stored document identifier.', {
      statusCode: 400,
      code: 'INVALID_STORED_FILENAME',
    });
  }

  const root = path.resolve(storageDir);
  const candidate = path.resolve(root, storedFilename);
  if (!candidate.startsWith(root + path.sep)) {
    throw new DocumentServiceError('Path traversal detected.', {
      statusCode: 403,
      code: 'PATH_TRAVERSAL_BLOCKED',
    });
  }
  return candidate;
}

/**
 * Generate a unique cryptographically random filename on the server.
 */
function generateStoredFilename(ext) {
  return `${crypto.randomUUID()}${ext}`;
}

/**
 * Strip any internal-only fields so server paths and stored filenames never leak to callers.
 * Matches the SupplyGuard AI GET/POST document metadata contract.
 */
function toPublicDocumentRecord(record) {
  if (!record) return null;
  const docType = record.doc_type || record.docType || record.document_type || record.documentType;
  const meta = DOCUMENT_TYPE_METADATA[docType];
  return {
    id: record.id,
    supplierId: record.supplier_id || record.supplierId,
    docType,
    docLabel: meta ? meta.label : docType,
    originalName:
      record.original_name || record.originalName || record.original_filename || record.originalFilename,
    mimeType: record.mime_type || record.mimeType,
    sizeBytes: record.size_bytes ?? record.sizeBytes ?? record.file_size ?? record.fileSize,
    status: record.status,
    uploadedBy: record.uploaded_by ?? record.uploadedBy ?? null,
    createdAt: record.created_at || record.createdAt || record.uploaded_at || record.uploadedAt,
    updatedAt: record.updated_at || record.updatedAt,
  };
}

/**
 * In-memory store implementing the repository contract for isolated tests.
 */
function createInMemoryDocumentStore() {
  const rows = new Map(); // key: `${supplierId}::${docType}`

  const keyFor = (supplierId, docType) => `${supplierId}::${docType}`;

  return {
    async findBySupplier(supplierId) {
      const list = [];
      for (const record of rows.values()) {
        if (record.supplier_id === supplierId) {
          list.push({ ...record });
        }
      }
      return list;
    },

    async findBySupplierAndType(supplierId, docType) {
      const rec = rows.get(keyFor(supplierId, docType));
      return rec ? { ...rec } : null;
    },

    async findById(documentId) {
      for (const record of rows.values()) {
        if (record.id === documentId) {
          return { ...record };
        }
      }
      return null;
    },

    async upsertDocument(record) {
      const stored = { ...record };
      rows.set(keyFor(stored.supplier_id, stored.doc_type), stored);
      return { ...stored };
    },

    async updateStatus(documentId, status, updatedAt) {
      for (const [k, record] of rows.entries()) {
        if (record.id === documentId) {
          const updated = { ...record, status, updated_at: updatedAt };
          rows.set(k, updated);
          return { ...updated };
        }
      }
      return null;
    },

    async deleteById(documentId) {
      for (const [k, record] of rows.entries()) {
        if (record.id === documentId) {
          rows.delete(k);
          return true;
        }
      }
      return false;
    },
  };
}

/**
 * SQLite store adapter compatible with callback-style `sqlite3` OR synchronous `better-sqlite3`.
 */
function createSqliteDocumentStore(db) {
  if (!db) {
    throw new DocumentServiceError('SQLite database instance is required.', {
      statusCode: 500,
      code: 'DB_NOT_CONFIGURED',
    });
  }

  const isBetterSqlite = typeof db.prepare === 'function' && typeof db.exec === 'function';

  function runAsync(sql, params = []) {
    if (isBetterSqlite) {
      return Promise.resolve(db.prepare(sql).run(...params));
    }
    return new Promise((resolve, reject) => {
      db.run(sql, params, function onRun(err) {
        if (err) return reject(err);
        return resolve({ changes: this?.changes ?? 0, lastID: this?.lastID });
      });
    });
  }

  function getAsync(sql, params = []) {
    if (isBetterSqlite) {
      return Promise.resolve(db.prepare(sql).get(...params) || null);
    }
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) return reject(err);
        return resolve(row || null);
      });
    });
  }

  function allAsync(sql, params = []) {
    if (isBetterSqlite) {
      return Promise.resolve(db.prepare(sql).all(...params));
    }
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        return resolve(rows || []);
      });
    });
  }

  return {
    async initSchema() {
      if (isBetterSqlite) {
        db.exec(DOCUMENT_TABLE_SQL);
        return;
      }
      const statements = DOCUMENT_TABLE_SQL.split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const stmt of statements) {
        await runAsync(stmt);
      }
    },

    async findBySupplier(supplierId) {
      return allAsync(
        `SELECT id, supplier_id, doc_type, original_name, stored_filename,
                mime_type, size_bytes, sha256, status, uploaded_by, created_at, updated_at
         FROM supplier_documents
         WHERE supplier_id = ?`,
        [supplierId]
      );
    },

    async findBySupplierAndType(supplierId, docType) {
      return getAsync(
        `SELECT id, supplier_id, doc_type, original_name, stored_filename,
                mime_type, size_bytes, sha256, status, uploaded_by, created_at, updated_at
         FROM supplier_documents
         WHERE supplier_id = ? AND doc_type = ?`,
        [supplierId, docType]
      );
    },

    async findById(documentId) {
      return getAsync(
        `SELECT id, supplier_id, doc_type, original_name, stored_filename,
                mime_type, size_bytes, sha256, status, uploaded_by, created_at, updated_at
         FROM supplier_documents
         WHERE id = ?`,
        [documentId]
      );
    },

    async upsertDocument(record) {
      await runAsync(
        `INSERT INTO supplier_documents (
          id, supplier_id, doc_type, original_name, stored_filename,
          mime_type, size_bytes, sha256, status, uploaded_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(supplier_id, doc_type) DO UPDATE SET
          id = excluded.id,
          original_name = excluded.original_name,
          stored_filename = excluded.stored_filename,
          mime_type = excluded.mime_type,
          size_bytes = excluded.size_bytes,
          sha256 = excluded.sha256,
          status = excluded.status,
          uploaded_by = excluded.uploaded_by,
          created_at = excluded.created_at,
          updated_at = excluded.updated_at`,
        [
          record.id,
          record.supplier_id,
          record.doc_type,
          record.original_name,
          record.stored_filename,
          record.mime_type,
          record.size_bytes,
          record.sha256,
          record.status,
          record.uploaded_by ?? null,
          record.created_at,
          record.updated_at,
        ]
      );
      return this.findBySupplierAndType(record.supplier_id, record.doc_type);
    },

    async updateStatus(documentId, status, updatedAt) {
      await runAsync(
        `UPDATE supplier_documents SET status = ?, updated_at = ? WHERE id = ?`,
        [status, updatedAt, documentId]
      );
      return this.findById(documentId);
    },

    async deleteById(documentId) {
      const res = await runAsync(`DELETE FROM supplier_documents WHERE id = ?`, [documentId]);
      return (res?.changes ?? 0) > 0;
    },
  };
}

/**
 * Create a configured DocumentService instance.
 *
 * @param {object} options
 * @param {object} [options.store] - Document repository (defaults to in-memory store if omitted).
 * @param {string} [options.storageDir] - Private directory outside public web root.
 * @param {function} [options.logger] - Safe metadata-only logger (never logs file bytes).
 */
function createDocumentService({ store, storageDir = DEFAULT_STORAGE_DIR, logger = null } = {}) {
  const repository = store || createInMemoryDocumentStore();
  const resolvedStorageDir = path.resolve(storageDir);
  // Serialize concurrent uploads/replacements per (supplierId, docType) slot to prevent orphaned files.
  const slotLocks = new Map();

  async function withSlotLock(slotKey, task) {
    const previous = slotLocks.get(slotKey) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    const chained = previous.then(() => current);
    slotLocks.set(slotKey, chained);

    await previous;
    try {
      return await task();
    } finally {
      release();
      if (slotLocks.get(slotKey) === chained) {
        slotLocks.delete(slotKey);
      }
    }
  }

  async function ensureStorageDir() {
    await fsp.mkdir(resolvedStorageDir, { recursive: true });
  }

  function logEvent(event, meta) {
    if (typeof logger === 'function') {
      logger(event, meta);
    }
  }

  /**
   * Upload or replace a supplier document.
   * Uploaded documents ALWAYS enter with status = 'Uploaded' (never 'Verified').
   */
  async function uploadDocument({
    supplierId,
    docType,
    documentType,
    file,
    uploadedBy = null,
    replace = false,
  }) {
    const validSupplierId = validateSupplierId(supplierId);
    const validDocType = validateDocumentType(docType ?? documentType);
    const shouldReplace = replace === true || replace === 'true' || replace === '1';

    if (!file) {
      throw new DocumentServiceError('No document file was provided.', {
        statusCode: 400,
        code: 'MISSING_FILE',
      });
    }

    const validatedFile = validateUploadedFile(file);
    const slotKey = `${validSupplierId}::${validDocType}`;

    return withSlotLock(slotKey, async () => {
      const existing = await repository.findBySupplierAndType(validSupplierId, validDocType);

      if (existing && !shouldReplace) {
        throw new DocumentServiceError(
          `A ${DOCUMENT_TYPE_METADATA[validDocType].label} already exists for this supplier. Use replace=true to replace it.`,
          { statusCode: 409, code: 'DUPLICATE_DOCUMENT' }
        );
      }

      await ensureStorageDir();

      const storedFilename = generateStoredFilename(validatedFile.ext);
      const targetPath = resolveSafeStoragePath(resolvedStorageDir, storedFilename);
      const now = new Date().toISOString();
      const safeUploadedBy =
        uploadedBy !== undefined && uploadedBy !== null && String(uploadedBy).trim()
          ? String(uploadedBy).trim().slice(0, 128)
          : null;

      // Exclusive create ('wx') prevents overwriting an existing file on disk.
      await fsp.writeFile(targetPath, file.buffer, { flag: 'wx', mode: 0o600 });

      const record = {
        id: crypto.randomUUID(),
        supplier_id: validSupplierId,
        doc_type: validDocType,
        original_name: validatedFile.safeOriginalFilename,
        stored_filename: storedFilename,
        mime_type: validatedFile.mimeType,
        size_bytes: validatedFile.fileSize,
        sha256: validatedFile.sha256,
        status: DOCUMENT_STATUS.UPLOADED, // NEVER auto-mark as 'Verified'
        uploaded_by: safeUploadedBy,
        created_at: now,
        updated_at: now,
      };

      let saved;
      try {
        saved = await repository.upsertDocument(record);
      } catch (err) {
        // Roll back new file on DB failure so no orphan files remain.
        await fsp.unlink(targetPath).catch(() => {});
        throw err;
      }

      // Remove previous stored file after DB commit when replacing.
      if (existing && existing.stored_filename && existing.stored_filename !== storedFilename) {
        try {
          const oldPath = resolveSafeStoragePath(resolvedStorageDir, existing.stored_filename);
          await fsp.unlink(oldPath).catch(() => {});
        } catch {
          // Ignore invalid legacy filename cleanup failures safely.
        }
      }

      logEvent('document.uploaded', {
        supplierId: validSupplierId,
        docType: validDocType,
        documentId: saved.id,
        status: saved.status,
        sizeBytes: saved.size_bytes,
        uploadedBy: saved.uploaded_by,
        replaced: Boolean(existing),
      });

      return {
        ...toPublicDocumentRecord(saved),
        replaced: Boolean(existing),
      };
    });
  }

  /**
   * Return normalized array of all 3 required supplier document slots.
   * Matches GET /api/suppliers/:id/documents contract: returns an array of objects.
   */
  async function getSupplierDocuments(supplierId) {
    const validSupplierId = validateSupplierId(supplierId);
    const records = await repository.findBySupplier(validSupplierId);
    const byType = new Map(records.map((r) => [r.doc_type || r.document_type, r]));

    return Object.values(DOCUMENT_TYPES).map((docType) => {
      const meta = DOCUMENT_TYPE_METADATA[docType];
      const existing = byType.get(docType);
      if (!existing) {
        return {
          id: null,
          supplierId: validSupplierId,
          docType,
          docLabel: meta.label,
          originalName: null,
          mimeType: null,
          sizeBytes: null,
          status: DOCUMENT_STATUS.MISSING,
          uploadedBy: null,
          createdAt: null,
          updatedAt: null,
        };
      }
      return toPublicDocumentRecord(existing);
    });
  }

  /**
   * Optional summary helper for risk/audit consumers.
   */
  async function getSupplierDocumentSummary(supplierId) {
    const documents = await getSupplierDocuments(supplierId);
    return {
      supplierId: validateSupplierId(supplierId),
      totalRequired: documents.length,
      missingCount: documents.filter((d) => d.status === DOCUMENT_STATUS.MISSING).length,
      uploadedCount: documents.filter((d) => d.status === DOCUMENT_STATUS.UPLOADED).length,
      verifiedCount: documents.filter((d) => d.status === DOCUMENT_STATUS.VERIFIED).length,
      documents,
    };
  }

  /**
   * Retrieve safe file stream metadata for authorized download/preview endpoints.
   * Never exposes the raw server path to HTTP responses.
   */
  async function getAuthorizedDocumentDownload({ supplierId, documentId }) {
    const validSupplierId = validateSupplierId(supplierId);
    const validDocumentId = validateDocumentId(documentId);

    const record = await repository.findById(validDocumentId);
    if (!record || record.supplier_id !== validSupplierId) {
      throw new DocumentServiceError('Document not found for this supplier.', {
        statusCode: 404,
        code: 'DOCUMENT_NOT_FOUND',
      });
    }

    const safePath = resolveSafeStoragePath(resolvedStorageDir, record.stored_filename);
    if (!fs.existsSync(safePath)) {
      throw new DocumentServiceError('Stored document file is unavailable.', {
        statusCode: 404,
        code: 'STORED_FILE_MISSING',
      });
    }

    return {
      document: toPublicDocumentRecord(record),
      createReadStream: () => fs.createReadStream(safePath),
    };
  }

  /**
   * Explicitly update verification status (must only be called from an admin/reviewer route).
   */
  async function updateDocumentStatus({ supplierId, documentId, status }) {
    const validSupplierId = validateSupplierId(supplierId);
    const validDocumentId = validateDocumentId(documentId);
    if (!Object.values(DOCUMENT_STATUS).includes(status) || status === DOCUMENT_STATUS.MISSING) {
      throw new DocumentServiceError(
        `Invalid status transition. Allowed values: ${DOCUMENT_STATUS.UPLOADED}, ${DOCUMENT_STATUS.VERIFIED}.`,
        { statusCode: 400, code: 'INVALID_STATUS' }
      );
    }

    const record = await repository.findById(validDocumentId);
    if (!record || record.supplier_id !== validSupplierId) {
      throw new DocumentServiceError('Document not found for this supplier.', {
        statusCode: 404,
        code: 'DOCUMENT_NOT_FOUND',
      });
    }

    const updated = await repository.updateStatus(validDocumentId, status, new Date().toISOString());
    return toPublicDocumentRecord(updated);
  }

  /**
   * Delete a supplier document and remove its file from private storage.
   */
  async function deleteDocument({ supplierId, documentId }) {
    const validSupplierId = validateSupplierId(supplierId);
    const validDocumentId = validateDocumentId(documentId);
    const record = await repository.findById(validDocumentId);
    if (!record || record.supplier_id !== validSupplierId) {
      throw new DocumentServiceError('Document not found for this supplier.', {
        statusCode: 404,
        code: 'DOCUMENT_NOT_FOUND',
      });
    }

    const deleted = await repository.deleteById(validDocumentId);
    if (deleted && record.stored_filename) {
      const safePath = resolveSafeStoragePath(resolvedStorageDir, record.stored_filename);
      await fsp.unlink(safePath).catch(() => {});
    }

    return { deleted, documentId: validDocumentId };
  }

  return {
    uploadDocument,
    getSupplierDocuments,
    getSupplierDocumentSummary,
    getAuthorizedDocumentDownload,
    updateDocumentStatus,
    deleteDocument,
  };
}

/**
 * Create a Multer middleware using memoryStorage (capped at 5 MB) so files are
 * validated by magic bytes BEFORE touching disk.
 * Accepts multipart field 'document' (primary) or 'file' and normalizes req.file.
 * Member 1 passes their installed `multer` instance here, or lets it require('multer').
 */
function createMulterUploadMiddleware(multerModule) {
  const multerLib = multerModule || require('multer');
  const upload = multerLib({
    storage: multerLib.memoryStorage(),
    limits: {
      fileSize: MAX_FILE_SIZE_BYTES,
      files: 1,
    },
    fileFilter(_req, file, cb) {
      try {
        const safeName = sanitizeOriginalFilename(file.originalname);
        validateFileExtension(safeName);
        cb(null, true);
      } catch (err) {
        cb(err);
      }
    },
  });

  const fieldsMiddleware = upload.fields([
    { name: 'document', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ]);

  return function handleMultipartDocument(req, res, next) {
    fieldsMiddleware(req, res, (err) => {
      if (err) return next(err);
      if (!req.file && req.files) {
        req.file = req.files.document?.[0] || req.files.file?.[0] || null;
      }
      return next();
    });
  };
}

/**
 * Normalize Multer and DocumentServiceError instances into safe HTTP responses.
 * Never leaks filesystem paths or stack traces.
 */
function mapErrorToHttpResponse(err) {
  if (!err) {
    return { statusCode: 500, body: { error: 'Unknown error.', code: 'INTERNAL_ERROR' } };
  }

  if (err instanceof DocumentServiceError) {
    return {
      statusCode: err.statusCode,
      body: { error: err.message, code: err.code },
    };
  }

  // Multer limit errors
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return {
        statusCode: 413,
        body: {
          error: 'File size exceeds the maximum allowed limit of 5 MB.',
          code: 'FILE_TOO_LARGE',
        },
      };
    }
    return {
      statusCode: 400,
      body: {
        error: 'Multipart upload validation failed.',
        code: err.code || 'UPLOAD_ERROR',
      },
    };
  }

  return {
    statusCode: 500,
    body: {
      error: 'An unexpected error occurred while processing the document.',
      code: 'INTERNAL_ERROR',
    },
  };
}

export {
  MAX_FILE_SIZE_BYTES,
  DOCUMENT_STATUS,
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_METADATA,
  ALLOWED_EXTENSIONS,
  DOCUMENT_TABLE_SQL,
  DocumentServiceError,
  validateSupplierId,
  validateDocumentId,
  validateDocumentType,
  sanitizeOriginalFilename,
  validateFileExtension,
  detectFileSignature,
  validateUploadedFile,
  resolveSafeStoragePath,
  generateStoredFilename,
  toPublicDocumentRecord,
  createInMemoryDocumentStore,
  createSqliteDocumentStore,
  createDocumentService,
  createMulterUploadMiddleware,
  mapErrorToHttpResponse,
};

