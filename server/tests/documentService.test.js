'use strict';

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  MAX_FILE_SIZE_BYTES,
  DOCUMENT_STATUS,
  DOCUMENT_TYPES,
  DocumentServiceError,
  createInMemoryDocumentStore,
  createDocumentService,
  resolveSafeStoragePath,
  mapErrorToHttpResponse,
} from '../documentService.js';

const VALID_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

async function withTempService(storeOverride) {
  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'sg-doc-test-'));
  const store = storeOverride || createInMemoryDocumentStore();
  const logs = [];
  const service = createDocumentService({
    store,
    storageDir: tempDir,
    logger: (event, meta) => logs.push({ event, meta }),
  });
  return {
    tempDir,
    store,
    logs,
    service,
    cleanup: () => fsp.rm(tempDir, { recursive: true, force: true }),
  };
}

test('1. Valid PDF upload succeeds, sets status=Uploaded (not Verified), uses UUID filename, and returns contract fields without exposing paths', async () => {
  const ctx = await withTempService();
  try {
    const result = await ctx.service.uploadDocument({
      supplierId: 'SUP-101',
      docType: DOCUMENT_TYPES.GST_CERTIFICATE,
      uploadedBy: 'user-42',
      file: {
        originalname: '../../etc/gst_cert.pdf',
        mimetype: 'application/octet-stream', // untrusted client mime should be ignored
        buffer: VALID_PDF,
        size: VALID_PDF.length,
      },
    });

    assert.equal(result.replaced, false);
    assert.ok(result.id);
    assert.equal(result.supplierId, 'SUP-101');
    assert.equal(result.docType, DOCUMENT_TYPES.GST_CERTIFICATE);
    assert.equal(result.originalName, 'gst_cert.pdf');
    assert.equal(result.mimeType, 'application/pdf');
    assert.equal(result.sizeBytes, VALID_PDF.length);
    assert.equal(result.status, DOCUMENT_STATUS.UPLOADED);
    assert.notEqual(result.status, DOCUMENT_STATUS.VERIFIED);
    assert.equal(result.uploadedBy, 'user-42');
    assert.ok(result.createdAt);
    assert.equal('storedFilename' in result, false);
    assert.equal('stored_filename' in result, false);
    assert.equal('storageDir' in result, false);

    const filesOnDisk = await fsp.readdir(ctx.tempDir);
    assert.equal(filesOnDisk.length, 1);
    assert.match(filesOnDisk[0], /^[0-9a-f-]{36}\.pdf$/i);

    // Logs must never contain file buffer contents
    assert.equal(ctx.logs.length, 1);
    assert.equal(JSON.stringify(ctx.logs[0]).includes('%PDF-'), false);
  } finally {
    await ctx.cleanup();
  }
});

test('2. Valid PNG and JPEG image uploads succeed with Uploaded status and normalize docType aliases', async () => {
  const ctx = await withTempService();
  try {
    const pngRes = await ctx.service.uploadDocument({
      supplierId: 'SUP-202',
      docType: 'business_license', // US spelling alias should normalize cleanly
      uploadedBy: 'user-7',
      file: { originalname: 'licence.png', buffer: VALID_PNG, size: VALID_PNG.length },
    });
    assert.equal(pngRes.docType, DOCUMENT_TYPES.BUSINESS_LICENCE);
    assert.equal(pngRes.status, DOCUMENT_STATUS.UPLOADED);
    assert.equal(pngRes.mimeType, 'image/png');

    const jpgRes = await ctx.service.uploadDocument({
      supplierId: 'SUP-202',
      docType: DOCUMENT_TYPES.REQUIRED_CERTIFICATIONS,
      uploadedBy: 'user-7',
      file: { originalname: 'iso9001.jpg', buffer: VALID_JPEG, size: VALID_JPEG.length },
    });
    assert.equal(jpgRes.status, DOCUMENT_STATUS.UPLOADED);
    assert.equal(jpgRes.mimeType, 'image/jpeg');
  } finally {
    await ctx.cleanup();
  }
});

test('3. Unsupported file extensions and double extensions are rejected without writing to disk', async () => {
  const ctx = await withTempService();
  try {
    for (const badName of ['malware.exe', 'notes.txt', 'vector.svg', 'gst.pdf.exe']) {
      await assert.rejects(
        () =>
          ctx.service.uploadDocument({
            supplierId: 'SUP-303',
            docType: DOCUMENT_TYPES.GST_CERTIFICATE,
            file: { originalname: badName, buffer: VALID_PDF, size: VALID_PDF.length },
          }),
        (err) => err instanceof DocumentServiceError && err.code === 'UNSUPPORTED_FILE_TYPE'
      );
    }

    const filesOnDisk = await fsp.readdir(ctx.tempDir);
    assert.equal(filesOnDisk.length, 0);
  } finally {
    await ctx.cleanup();
  }
});

test('4. Files exceeding 5 MB are rejected (413 FILE_TOO_LARGE) and Multer limit maps cleanly', async () => {
  const ctx = await withTempService();
  try {
    const oversized = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1, 0x20);
    VALID_PDF.copy(oversized, 0);

    await assert.rejects(
      () =>
        ctx.service.uploadDocument({
          supplierId: 'SUP-404',
          docType: DOCUMENT_TYPES.GST_CERTIFICATE,
          file: { originalname: 'huge.pdf', buffer: oversized, size: oversized.length },
        }),
      (err) =>
        err instanceof DocumentServiceError &&
        err.statusCode === 413 &&
        err.code === 'FILE_TOO_LARGE'
    );

    const mapped = mapErrorToHttpResponse({ name: 'MulterError', code: 'LIMIT_FILE_SIZE' });
    assert.equal(mapped.statusCode, 413);
    assert.equal(mapped.body.code, 'FILE_TOO_LARGE');
  } finally {
    await ctx.cleanup();
  }
});

test('5. Missing or invalid supplier ID is rejected', async () => {
  const ctx = await withTempService();
  try {
    for (const badId of [undefined, null, '', '   ']) {
      await assert.rejects(
        () =>
          ctx.service.uploadDocument({
            supplierId: badId,
            docType: DOCUMENT_TYPES.GST_CERTIFICATE,
            file: { originalname: 'gst.pdf', buffer: VALID_PDF, size: VALID_PDF.length },
          }),
        (err) => err instanceof DocumentServiceError && err.code === 'MISSING_SUPPLIER_ID'
      );
    }

    await assert.rejects(
      () =>
        ctx.service.uploadDocument({
          supplierId: '../admin',
          docType: DOCUMENT_TYPES.GST_CERTIFICATE,
          file: { originalname: 'gst.pdf', buffer: VALID_PDF, size: VALID_PDF.length },
        }),
      (err) => err instanceof DocumentServiceError && err.code === 'INVALID_SUPPLIER_ID'
    );
  } finally {
    await ctx.cleanup();
  }
});

test('6. Duplicate upload is blocked unless replace=true, and replacement deletes old file', async () => {
  const ctx = await withTempService();
  try {
    await ctx.service.uploadDocument({
      supplierId: 'SUP-606',
      docType: DOCUMENT_TYPES.BUSINESS_LICENCE,
      file: { originalname: 'v1.pdf', buffer: VALID_PDF, size: VALID_PDF.length },
    });

    const firstFiles = await fsp.readdir(ctx.tempDir);
    assert.equal(firstFiles.length, 1);

    await assert.rejects(
      () =>
        ctx.service.uploadDocument({
          supplierId: 'SUP-606',
          docType: DOCUMENT_TYPES.BUSINESS_LICENCE,
          file: { originalname: 'v2.png', buffer: VALID_PNG, size: VALID_PNG.length },
          replace: false,
        }),
      (err) =>
        err instanceof DocumentServiceError &&
        err.statusCode === 409 &&
        err.code === 'DUPLICATE_DOCUMENT'
    );

    const replaceRes = await ctx.service.uploadDocument({
      supplierId: 'SUP-606',
      docType: DOCUMENT_TYPES.BUSINESS_LICENCE,
      file: { originalname: 'v2.png', buffer: VALID_PNG, size: VALID_PNG.length },
      replace: true,
    });

    assert.equal(replaceRes.replaced, true);
    assert.equal(replaceRes.originalName, 'v2.png');
    assert.equal(replaceRes.status, DOCUMENT_STATUS.UPLOADED);

    const filesAfterReplace = await fsp.readdir(ctx.tempDir);
    assert.equal(filesAfterReplace.length, 1);
    assert.notEqual(filesAfterReplace[0], firstFiles[0]);
  } finally {
    await ctx.cleanup();
  }
});

test('7. Invalid file content, spoofed extensions, and empty files are rejected', async () => {
  const ctx = await withTempService();
  try {
    // Executable / script bytes masquerading as PDF
    const fakeScript = Buffer.from('<script>alert(1)</script>');
    await assert.rejects(
      () =>
        ctx.service.uploadDocument({
          supplierId: 'SUP-707',
          docType: DOCUMENT_TYPES.GST_CERTIFICATE,
          file: { originalname: 'evil.pdf', buffer: fakeScript, size: fakeScript.length },
        }),
      (err) => err instanceof DocumentServiceError && err.code === 'INVALID_FILE_CONTENT'
    );

    // Valid PNG bytes renamed to .pdf (signature mismatch)
    await assert.rejects(
      () =>
        ctx.service.uploadDocument({
          supplierId: 'SUP-707',
          docType: DOCUMENT_TYPES.GST_CERTIFICATE,
          file: { originalname: 'renamed.pdf', buffer: VALID_PNG, size: VALID_PNG.length },
        }),
      (err) => err instanceof DocumentServiceError && err.code === 'FILE_SIGNATURE_MISMATCH'
    );

    // Empty 0-byte file
    await assert.rejects(
      () =>
        ctx.service.uploadDocument({
          supplierId: 'SUP-707',
          docType: DOCUMENT_TYPES.GST_CERTIFICATE,
          file: { originalname: 'empty.pdf', buffer: Buffer.alloc(0), size: 0 },
        }),
      (err) => err instanceof DocumentServiceError && err.code === 'EMPTY_FILE'
    );
  } finally {
    await ctx.cleanup();
  }
});

test('8. Upload failure rolls back disk write and path traversal is blocked', async () => {
  const failingStore = {
    ...createInMemoryDocumentStore(),
    async upsertDocument() {
      throw new Error('SQLITE_BUSY: database is locked');
    },
  };
  const ctx = await withTempService(failingStore);
  try {
    await assert.rejects(
      () =>
        ctx.service.uploadDocument({
          supplierId: 'SUP-808',
          docType: DOCUMENT_TYPES.GST_CERTIFICATE,
          file: { originalname: 'gst.pdf', buffer: VALID_PDF, size: VALID_PDF.length },
        }),
      /SQLITE_BUSY/
    );

    // File written before DB insert must be rolled back
    const filesOnDisk = await fsp.readdir(ctx.tempDir);
    assert.equal(filesOnDisk.length, 0);

    // Path traversal blocked
    assert.throws(
      () => resolveSafeStoragePath(ctx.tempDir, '../secret.pdf'),
      (err) => err instanceof DocumentServiceError && err.code === 'INVALID_STORED_FILENAME'
    );
  } finally {
    await ctx.cleanup();
  }
});

test('9. GET returns array of contract objects; Uploaded vs Verified lifecycle works and replacing resets Verified to Uploaded', async () => {
  const ctx = await withTempService();
  try {
    const initial = await ctx.service.getSupplierDocuments('SUP-909');
    assert.equal(Array.isArray(initial), true);
    assert.equal(initial.length, 3);
    assert.ok(initial.every((d) => d.status === DOCUMENT_STATUS.MISSING));
    for (const key of ['id', 'supplierId', 'docType', 'originalName', 'mimeType', 'sizeBytes', 'status', 'uploadedBy', 'createdAt']) {
      assert.equal(key in initial[0], true);
    }

    const uploaded = await ctx.service.uploadDocument({
      supplierId: 'SUP-909',
      docType: DOCUMENT_TYPES.GST_CERTIFICATE,
      uploadedBy: 'supplier-rep',
      file: { originalname: 'gst.pdf', buffer: VALID_PDF, size: VALID_PDF.length },
    });
    assert.equal(uploaded.status, DOCUMENT_STATUS.UPLOADED);

    const verified = await ctx.service.updateDocumentStatus({
      supplierId: 'SUP-909',
      documentId: uploaded.id,
      status: DOCUMENT_STATUS.VERIFIED,
    });
    assert.equal(verified.status, DOCUMENT_STATUS.VERIFIED);

    const summaryAfterVerify = await ctx.service.getSupplierDocumentSummary('SUP-909');
    assert.equal(summaryAfterVerify.missingCount, 2);
    assert.equal(summaryAfterVerify.uploadedCount, 0);
    assert.equal(summaryAfterVerify.verifiedCount, 1);

    // Replacing a Verified document resets its status back to Uploaded
    const replaced = await ctx.service.uploadDocument({
      supplierId: 'SUP-909',
      docType: DOCUMENT_TYPES.GST_CERTIFICATE,
      uploadedBy: 'supplier-rep',
      file: { originalname: 'gst_new.pdf', buffer: VALID_PDF, size: VALID_PDF.length },
      replace: 'true',
    });
    assert.equal(replaced.status, DOCUMENT_STATUS.UPLOADED);
    assert.equal(fs.existsSync(ctx.tempDir), true);
  } finally {
    await ctx.cleanup();
  }
});

test('10. updateDocumentStatus and deleteDocument reject missing or invalid documentId with 400 MISSING_DOCUMENT_ID', async () => {
  const ctx = await withTempService();
  try {
    for (const badDocId of [undefined, null, '', '   ', 12345]) {
      await assert.rejects(
        () =>
          ctx.service.updateDocumentStatus({
            supplierId: 'SUP-1010',
            documentId: badDocId,
            status: DOCUMENT_STATUS.VERIFIED,
          }),
        (err) =>
          err instanceof DocumentServiceError &&
          err.statusCode === 400 &&
          err.code === 'MISSING_DOCUMENT_ID'
      );

      await assert.rejects(
        () =>
          ctx.service.deleteDocument({
            supplierId: 'SUP-1010',
            documentId: badDocId,
          }),
        (err) =>
          err instanceof DocumentServiceError &&
          err.statusCode === 400 &&
          err.code === 'MISSING_DOCUMENT_ID'
      );
    }
  } finally {
    await ctx.cleanup();
  }
});

test('11. Concurrent replace=true uploads serialize cleanly and leave zero orphaned files on disk', async () => {
  const baseStore = createInMemoryDocumentStore();
  // Introduce a short async delay in upsertDocument to force overlap without slot locking.
  const delayedStore = {
    ...baseStore,
    async upsertDocument(record) {
      await new Promise((r) => setTimeout(r, 15));
      return baseStore.upsertDocument(record);
    },
  };
  const ctx = await withTempService(delayedStore);
  try {
    await ctx.service.uploadDocument({
      supplierId: 'SUP-1111',
      docType: DOCUMENT_TYPES.GST_CERTIFICATE,
      file: { originalname: 'v1.pdf', buffer: VALID_PDF, size: VALID_PDF.length },
    });

    const [r2, r3] = await Promise.all([
      ctx.service.uploadDocument({
        supplierId: 'SUP-1111',
        docType: DOCUMENT_TYPES.GST_CERTIFICATE,
        file: { originalname: 'v2.png', buffer: VALID_PNG, size: VALID_PNG.length },
        replace: true,
      }),
      ctx.service.uploadDocument({
        supplierId: 'SUP-1111',
        docType: DOCUMENT_TYPES.GST_CERTIFICATE,
        file: { originalname: 'v3.jpg', buffer: VALID_JPEG, size: VALID_JPEG.length },
        replace: true,
      }),
    ]);

    assert.equal(r2.status, DOCUMENT_STATUS.UPLOADED);
    assert.equal(r3.status, DOCUMENT_STATUS.UPLOADED);
    assert.equal(r3.originalName, 'v3.jpg');

    const filesOnDisk = await fsp.readdir(ctx.tempDir);
    assert.equal(filesOnDisk.length, 1);
    assert.match(filesOnDisk[0], /\.jpg$/i);
  } finally {
    await ctx.cleanup();
  }
});

test('12. Strengthened PDF signature rejects truncated %PDF-1 stub while accepting %PDF-2.0', async () => {
  const ctx = await withTempService();
  try {
    const truncatedStub = Buffer.from('%PDF-1');
    await assert.rejects(
      () =>
        ctx.service.uploadDocument({
          supplierId: 'SUP-1212',
          docType: DOCUMENT_TYPES.GST_CERTIFICATE,
          file: { originalname: 'stub.pdf', buffer: truncatedStub, size: truncatedStub.length },
        }),
      (err) => err instanceof DocumentServiceError && err.code === 'INVALID_FILE_CONTENT'
    );

    const pdf20 = Buffer.from('%PDF-2.0\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
    const okRes = await ctx.service.uploadDocument({
      supplierId: 'SUP-1212',
      docType: DOCUMENT_TYPES.GST_CERTIFICATE,
      file: { originalname: 'valid20.pdf', buffer: pdf20, size: pdf20.length },
    });
    assert.equal(okRes.status, DOCUMENT_STATUS.UPLOADED);
    assert.equal(okRes.mimeType, 'application/pdf');
  } finally {
    await ctx.cleanup();
  }
});

test('13. getAuthorizedDocumentDownload and deleteDocument enforce supplier ownership and clean disk storage', async () => {
  const ctx = await withTempService();
  try {
    const uploaded = await ctx.service.uploadDocument({
      supplierId: 'SUP-1313',
      docType: DOCUMENT_TYPES.BUSINESS_LICENCE,
      file: { originalname: 'licence.pdf', buffer: VALID_PDF, size: VALID_PDF.length },
    });

    // Cross-supplier access must fail with 404 DOCUMENT_NOT_FOUND
    await assert.rejects(
      () =>
        ctx.service.getAuthorizedDocumentDownload({
          supplierId: 'SUP-OTHER',
          documentId: uploaded.id,
        }),
      (err) => err instanceof DocumentServiceError && err.statusCode === 404
    );

    const dl = await ctx.service.getAuthorizedDocumentDownload({
      supplierId: 'SUP-1313',
      documentId: uploaded.id,
    });
    assert.equal(dl.document.originalName, 'licence.pdf');
    const stream = dl.createReadStream();
    await new Promise((resolve, reject) => {
      stream.once('error', reject);
      stream.once('close', resolve);
      stream.once('open', () => stream.destroy());
    });

    const del = await ctx.service.deleteDocument({
      supplierId: 'SUP-1313',
      documentId: uploaded.id,
    });
    assert.equal(del.deleted, true);

    const filesOnDisk = await fsp.readdir(ctx.tempDir);
    assert.equal(filesOnDisk.length, 0);
  } finally {
    await ctx.cleanup();
  }
});


