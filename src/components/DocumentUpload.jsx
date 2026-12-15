import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * SupplyGuard AI — Member 4 (Document Upload Engineer)
 * Supplier Document Upload Component
 *
 * Self-contained React component requiring only React (no extra npm packages).
 * Communicates with Member 1's Express endpoints and notifies Member 2's parent
 * container via callbacks whenever document status changes.
 */

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

export const DOCUMENT_SLOTS = [
  {
    docType: 'gst_certificate',
    label: 'GST Registration Certificate',
    description: 'Official Goods & Services Tax registration certificate (PDF or image).',
  },
  {
    docType: 'business_licence',
    label: 'Business Licence',
    description: 'Valid municipal, trade, or incorporation business licence.',
  },
  {
    docType: 'required_certifications',
    label: 'Required Certifications',
    description: 'ISO, quality, safety, or industry compliance certification.',
  },
];

const STATUS_STYLES = {
  Missing: {
    bg: '#fef3c7',
    color: '#92400e',
    border: '#fcd34d',
    label: 'Missing',
  },
  Uploaded: {
    bg: '#dbeafe',
    color: '#1e40af',
    border: '#93c5fd',
    label: 'Uploaded (Pending Verification)',
  },
  Verified: {
    bg: '#d1fae5',
    color: '#065f46',
    border: '#6ee7b7',
    label: 'Verified',
  },
};

function formatBytes(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getFileExtension(filename) {
  if (typeof filename !== 'string') return '';
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

async function inspectClientMagicBytes(file) {
  if (typeof file?.slice !== 'function') return true;
  try {
    const slice = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(slice);
    const ext = getFileExtension(file.name);

    if (ext === '.pdf') {
      // "%PDF-1" or "%PDF-2"
      return (
        bytes.length >= 6 &&
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d &&
        (bytes[5] === 0x31 || bytes[5] === 0x32)
      );
    }

    if (ext === '.png') {
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    }

    if (ext === '.jpg' || ext === '.jpeg') {
      return (
        bytes.length >= 4 &&
        bytes[0] === 0xff &&
        bytes[1] === 0xd8 &&
        bytes[2] === 0xff &&
        bytes[3] >= 0xc0 &&
        bytes[3] <= 0xfe
      );
    }

    return false;
  } catch {
    // Fall back to server-side validation if browser cannot slice buffer.
    return true;
  }
}

async function validateFileClientSide(file) {
  if (!file) {
    return 'Please select a file to upload.';
  }

  const ext = getFileExtension(file.name);
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return 'Unsupported file type. Allowed formats: PDF, JPG, JPEG, PNG.';
  }

  if (file.size === 0) {
    return 'The selected file is empty (0 bytes).';
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File size (${formatBytes(file.size)}) exceeds the 5 MB limit.`;
  }

  const validSignature = await inspectClientMagicBytes(file);
  if (!validSignature) {
    return 'File content does not match its extension. Please upload a valid PDF, JPG, or PNG file.';
  }

  return null;
}

function normalizeDocumentsList(rawPayload) {
  const rawList = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.documents)
    ? rawPayload.documents
    : [];

  const map = new Map();
  for (const doc of rawList) {
    const key = doc?.docType || doc?.documentType;
    if (key) {
      map.set(key, doc);
    }
  }

  return DOCUMENT_SLOTS.map((slot) => {
    const existing = map.get(slot.docType);
    if (existing) {
      return {
        ...slot,
        ...existing,
        docType: slot.docType,
        docLabel: existing.docLabel || existing.documentLabel || slot.label,
        originalName: existing.originalName || existing.originalFilename || null,
        sizeBytes: existing.sizeBytes ?? existing.fileSize ?? null,
        createdAt: existing.createdAt || existing.uploadedAt || null,
        uploadedBy: existing.uploadedBy ?? null,
        status: existing.status || 'Missing',
      };
    }
    return {
      ...slot,
      id: null,
      docLabel: slot.label,
      originalName: null,
      mimeType: null,
      sizeBytes: null,
      uploadedBy: null,
      status: 'Missing',
      createdAt: null,
      updatedAt: null,
    };
  });
}

export default function DocumentUpload({
  supplierId,
  supplierName = '',
  apiBaseUrl = '/api',
  authToken = null,
  getAuthHeaders = null,
  withCredentials = true,
  refreshTrigger = 0,
  initialDocuments = null,
  onUploadSuccess = null,
  onDocumentsLoaded = null,
  onStatusChange = null,
  onError = null,
}) {
  const [documents, setDocuments] = useState(() => normalizeDocumentsList(initialDocuments));
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [dragActiveType, setDragActiveType] = useState(null);
  const [replaceModeType, setReplaceModeType] = useState(null);
  const [uploadStateByType, setUploadStateByType] = useState({});
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', text: string }

  const fileInputRefs = useRef({});
  const activeXhrRefs = useRef({});
  const activeSupplierIdRef = useRef(supplierId);
  activeSupplierIdRef.current = supplierId;

  const normalizedBaseUrl = useMemo(() => {
    const raw = typeof apiBaseUrl === 'string' && apiBaseUrl.trim() ? apiBaseUrl.trim() : '/api';
    return raw.replace(/\/+$/, '');
  }, [apiBaseUrl]);
  const hasSupplierId = Boolean(supplierId && String(supplierId).trim());

  const buildHeaders = useCallback(
    ({ omitContentType = false } = {}) => {
      const headers = {};
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      if (typeof getAuthHeaders === 'function') {
        const custom = getAuthHeaders() || {};
        for (const [key, value] of Object.entries(custom)) {
          if (omitContentType && key.toLowerCase() === 'content-type') {
            continue;
          }
          headers[key] = value;
        }
      }
      return headers;
    },
    [authToken, getAuthHeaders]
  );

  const abortAllActiveUploads = useCallback(() => {
    const xhrs = activeXhrRefs.current;
    Object.keys(xhrs).forEach((key) => {
      const xhr = xhrs[key];
      delete xhrs[key];
      if (xhr && xhr.readyState !== 4) {
        xhr.abort();
      }
    });
  }, []);

  const fetchDocuments = useCallback(
    async (signal) => {
      const requestSupplierId = supplierId;
      if (!hasSupplierId) {
        setDocuments(normalizeDocumentsList(null));
        setLoadingList(false);
        return;
      }

      setLoadingList(true);
      setListError('');

      try {
        const encodedId = encodeURIComponent(String(requestSupplierId).trim());
        const fetchOptions = {
          method: 'GET',
          headers: buildHeaders(),
          credentials: withCredentials ? 'include' : 'same-origin',
        };
        if (typeof AbortSignal !== 'undefined' && signal instanceof AbortSignal) {
          fetchOptions.signal = signal;
        }
        const response = await fetch(`${normalizedBaseUrl}/suppliers/${encodedId}/documents`, fetchOptions);

        const payload = await response.json().catch(() => ({}));
        if (activeSupplierIdRef.current !== requestSupplierId) return;

        if (!response.ok) {
          const authHint =
            response.status === 401
              ? 'Authentication required. Please sign in and retry.'
              : response.status === 403
              ? 'You are not authorized to view documents for this supplier.'
              : null;
          throw new Error(
            payload?.error || authHint || `Failed to load documents (HTTP ${response.status}).`
          );
        }

        const normalized = normalizeDocumentsList(payload);
        const summary = {
          totalRequired: normalized.length,
          missingCount: normalized.filter((d) => d.status === 'Missing').length,
          uploadedCount: normalized.filter((d) => d.status === 'Uploaded').length,
          verifiedCount: normalized.filter((d) => d.status === 'Verified').length,
        };
        setDocuments(normalized);
        if (typeof onDocumentsLoaded === 'function') {
          onDocumentsLoaded({
            supplierId: requestSupplierId,
            summary,
            documents: normalized,
          });
        }
        if (typeof onStatusChange === 'function') {
          onStatusChange({
            supplierId: requestSupplierId,
            summary,
            documents: normalized,
          });
        }
      } catch (err) {
        if (err?.name === 'AbortError' || activeSupplierIdRef.current !== requestSupplierId) {
          return;
        }
        const msg = err?.message || 'Unable to load supplier document status.';
        setListError(msg);
        if (typeof onError === 'function') {
          onError(err);
        }
      } finally {
        if (activeSupplierIdRef.current === requestSupplierId) {
          setLoadingList(false);
        }
      }
    },
    [
      hasSupplierId,
      supplierId,
      normalizedBaseUrl,
      buildHeaders,
      withCredentials,
      onDocumentsLoaded,
      onStatusChange,
      onError,
    ]
  );

  // Reset UI state and abort prior supplier uploads whenever supplierId changes.
  useEffect(() => {
    abortAllActiveUploads();
    setUploadStateByType({});
    setReplaceModeType(null);
    setDragActiveType(null);
    setBanner(null);
    setListError('');
    setDocuments(normalizeDocumentsList(null));
  }, [supplierId, abortAllActiveUploads]);

  useEffect(() => {
    const controller = new AbortController();
    fetchDocuments(controller.signal);
    return () => controller.abort();
  }, [fetchDocuments, refreshTrigger]);

  useEffect(() => {
    return () => {
      abortAllActiveUploads();
    };
  }, [abortAllActiveUploads]);

  const setSlotState = useCallback((documentType, patch) => {
    setUploadStateByType((prev) => ({
      ...prev,
      [documentType]: {
        uploading: false,
        progress: 0,
        error: '',
        success: '',
        ...(prev[documentType] || {}),
        ...patch,
      },
    }));
  }, []);

  const performUpload = useCallback(
    async (docType, file, isReplace) => {
      const targetSupplierId = supplierId;
      if (!hasSupplierId) {
        const msg = 'Cannot upload document: a valid Supplier ID is required.';
        setSlotState(docType, { error: msg, success: '' });
        setBanner({ type: 'error', text: msg });
        return;
      }

      const validationError = await validateFileClientSide(file);
      if (activeSupplierIdRef.current !== targetSupplierId) return;
      if (validationError) {
        setSlotState(docType, { uploading: false, progress: 0, error: validationError, success: '' });
        setBanner({ type: 'error', text: validationError });
        return;
      }

      setBanner(null);
      setSlotState(docType, {
        uploading: true,
        progress: 0,
        error: '',
        success: '',
      });

      const encodedId = encodeURIComponent(String(targetSupplierId).trim());
      const endpoint = `${normalizedBaseUrl}/suppliers/${encodedId}/documents`;

      const formData = new FormData();
      formData.append('docType', docType);
      formData.append('replace', isReplace ? 'true' : 'false');
      formData.append('document', file);

      const xhr = new XMLHttpRequest();
      activeXhrRefs.current[docType] = xhr;

      xhr.open('POST', endpoint, true);
      xhr.withCredentials = Boolean(withCredentials);

      // Omit Content-Type so browser automatically supplies multipart/form-data boundary.
      const headers = buildHeaders({ omitContentType: true });
      Object.entries(headers).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          xhr.setRequestHeader(key, String(value));
        }
      });

      xhr.upload.onprogress = (event) => {
        if (activeSupplierIdRef.current !== targetSupplierId) return;
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
          setSlotState(docType, { uploading: true, progress: pct });
        }
      };

      xhr.onload = async () => {
        if (activeXhrRefs.current[docType] === xhr) {
          delete activeXhrRefs.current[docType];
        }
        if (activeSupplierIdRef.current !== targetSupplierId) return;

        let payload = {};
        try {
          payload = JSON.parse(xhr.responseText || '{}');
        } catch {
          payload = {};
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          const slotMeta = DOCUMENT_SLOTS.find((s) => s.docType === docType);
          const uploadedDoc = payload.document || payload;
          const successMsg = `${slotMeta?.label || docType} ${
            isReplace ? 'replaced' : 'uploaded'
          } successfully. Status is now "Uploaded" (pending verification).`;

          setSlotState(docType, {
            uploading: false,
            progress: 100,
            error: '',
            success: successMsg,
          });
          setReplaceModeType(null);
          setBanner({ type: 'success', text: successMsg });

          await fetchDocuments();
          if (activeSupplierIdRef.current !== targetSupplierId) return;

          if (typeof onUploadSuccess === 'function') {
            onUploadSuccess({
              supplierId: targetSupplierId,
              docType,
              replaced: Boolean(payload.replaced ?? isReplace),
              document: uploadedDoc || null,
            });
          }
        } else {
          const errMsg =
            payload.error ||
            (xhr.status === 401
              ? 'Authentication required. Please sign in and retry.'
              : xhr.status === 403
              ? 'You are not authorized to upload documents for this supplier.'
              : xhr.status === 413
              ? 'File exceeds the maximum allowed size of 5 MB.'
              : xhr.status === 409
              ? 'A document already exists for this slot. Click "Replace Document" to update it.'
              : `Upload failed (HTTP ${xhr.status}).`);

          setSlotState(docType, {
            uploading: false,
            progress: 0,
            error: errMsg,
            success: '',
          });
          setBanner({ type: 'error', text: errMsg });

          if (typeof onError === 'function') {
            onError(new Error(errMsg));
          }
        }
      };

      xhr.onerror = () => {
        if (activeXhrRefs.current[docType] === xhr) {
          delete activeXhrRefs.current[docType];
        }
        if (activeSupplierIdRef.current !== targetSupplierId) return;
        const errMsg = 'Network error while uploading document. Please try again.';
        setSlotState(docType, { uploading: false, progress: 0, error: errMsg, success: '' });
        setBanner({ type: 'error', text: errMsg });
        if (typeof onError === 'function') {
          onError(new Error(errMsg));
        }
      };

      xhr.onabort = () => {
        if (activeXhrRefs.current[docType] === xhr) {
          delete activeXhrRefs.current[docType];
        }
        if (activeSupplierIdRef.current !== targetSupplierId) return;
        setSlotState(docType, { uploading: false, progress: 0, error: 'Upload cancelled.', success: '' });
      };

      xhr.send(formData);
    },
    [
      hasSupplierId,
      supplierId,
      normalizedBaseUrl,
      withCredentials,
      buildHeaders,
      setSlotState,
      fetchDocuments,
      onUploadSuccess,
      onError,
    ]
  );

  const handleFileInputChange = (documentType, isReplace, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      performUpload(documentType, file, isReplace);
    }
  };

  const handleDrop = (documentType, isReplace, event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActiveType(null);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      performUpload(documentType, file, isReplace);
    }
  };

  const summary = useMemo(() => {
    return {
      total: documents.length,
      missing: documents.filter((d) => d.status === 'Missing').length,
      uploaded: documents.filter((d) => d.status === 'Uploaded').length,
      verified: documents.filter((d) => d.status === 'Verified').length,
    };
  }, [documents]);

  return (
    <section className="sg-doc-container" aria-label="Supplier Document Upload">
      <style>{`
        .sg-doc-container {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color: #0f172a;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 20px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
          max-width: 1120px;
          margin: 0 auto;
          box-sizing: border-box;
        }
        .sg-doc-container *, .sg-doc-container *::before, .sg-doc-container *::after {
          box-sizing: border-box;
        }
        .sg-doc-header {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          padding-bottom: 16px;
          border-bottom: 1px solid #e2e8f0;
          margin-bottom: 16px;
        }
        .sg-doc-title {
          margin: 0;
          font-size: 1.2rem;
          font-weight: 700;
          color: #0f172a;
        }
        .sg-doc-subtitle {
          margin: 4px 0 0;
          font-size: 0.875rem;
          color: #475569;
        }
        .sg-doc-summary {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-items: center;
        }
        .sg-doc-pill {
          font-size: 0.78rem;
          font-weight: 600;
          padding: 4px 10px;
          border-radius: 999px;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          color: #334155;
        }
        .sg-doc-banner {
          padding: 10px 14px;
          border-radius: 8px;
          font-size: 0.875rem;
          margin-bottom: 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }
        .sg-doc-banner-success {
          background: #ecfdf5;
          border: 1px solid #6ee7b7;
          color: #065f46;
        }
        .sg-doc-banner-error {
          background: #fef2f2;
          border: 1px solid #fca5a5;
          color: #991b1b;
        }
        .sg-doc-banner-warning {
          background: #fffbeb;
          border: 1px solid #fcd34d;
          color: #92400e;
        }
        .sg-doc-dismiss {
          background: transparent;
          border: none;
          cursor: pointer;
          font-weight: 700;
          color: inherit;
          font-size: 1rem;
          line-height: 1;
          padding: 2px 6px;
        }
        .sg-doc-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
          gap: 16px;
        }
        .sg-doc-card {
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 16px;
          background: #f8fafc;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 12px;
        }
        .sg-doc-card-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 8px;
        }
        .sg-doc-card-title {
          margin: 0;
          font-size: 1rem;
          font-weight: 600;
          color: #0f172a;
        }
        .sg-doc-card-desc {
          margin: 4px 0 0;
          font-size: 0.8rem;
          color: #64748b;
        }
        .sg-doc-badge {
          display: inline-block;
          font-size: 0.72rem;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 999px;
          white-space: nowrap;
        }
        .sg-doc-meta {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 0.8rem;
          color: #334155;
        }
        .sg-doc-meta-row {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 4px;
        }
        .sg-doc-meta-row:last-child {
          margin-bottom: 0;
        }
        .sg-doc-meta-name {
          font-weight: 600;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 185px;
        }
        .sg-doc-dropzone {
          border: 2px dashed #cbd5e1;
          border-radius: 8px;
          background: #ffffff;
          padding: 18px 12px;
          text-align: center;
          cursor: pointer;
          transition: border-color 0.15s ease, background-color 0.15s ease;
        }
        .sg-doc-dropzone:hover:not(.sg-doc-dropzone-disabled),
        .sg-doc-dropzone-active {
          border-color: #2563eb;
          background: #eff6ff;
        }
        .sg-doc-dropzone-disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .sg-doc-dropzone-main {
          margin: 0;
          font-size: 0.85rem;
          font-weight: 600;
          color: #1e293b;
        }
        .sg-doc-dropzone-sub {
          margin: 4px 0 0;
          font-size: 0.75rem;
          color: #64748b;
        }
        .sg-doc-progress-wrap {
          background: #e2e8f0;
          border-radius: 999px;
          height: 8px;
          overflow: hidden;
        }
        .sg-doc-progress-bar {
          height: 100%;
          background: #2563eb;
          transition: width 0.15s ease;
        }
        .sg-doc-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-items: center;
        }
        .sg-doc-btn {
          border-radius: 6px;
          font-size: 0.82rem;
          font-weight: 600;
          padding: 7px 12px;
          cursor: pointer;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #1e293b;
        }
        .sg-doc-btn:hover:not(:disabled) {
          background: #f1f5f9;
        }
        .sg-doc-btn-primary {
          background: #2563eb;
          border-color: #2563eb;
          color: #ffffff;
        }
        .sg-doc-btn-primary:hover:not(:disabled) {
          background: #1d4ed8;
        }
        .sg-doc-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .sg-doc-inline-msg {
          font-size: 0.78rem;
          margin: 0;
        }
        .sg-doc-inline-err {
          color: #b91c1c;
        }
        .sg-doc-inline-ok {
          color: #047857;
        }
        .sg-doc-note {
          font-size: 0.75rem;
          color: #b45309;
          margin: 0;
        }
        @media (max-width: 640px) {
          .sg-doc-container {
            padding: 14px;
          }
          .sg-doc-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="sg-doc-header">
        <div>
          <h2 className="sg-doc-title">
            Supplier Compliance Documents{supplierName ? ` — ${supplierName}` : ''}
          </h2>
          <p className="sg-doc-subtitle">
            {hasSupplierId ? `Supplier ID: ${supplierId}` : 'No supplier selected'} · Allowed: PDF,
            JPG, JPEG, PNG (max 5 MB)
          </p>
        </div>

        <div className="sg-doc-summary" aria-label="Document status summary">
          <span className="sg-doc-pill">Missing: {summary.missing}</span>
          <span className="sg-doc-pill">Uploaded: {summary.uploaded}</span>
          <span className="sg-doc-pill">Verified: {summary.verified}</span>
          <button
            type="button"
            className="sg-doc-btn"
            onClick={() => fetchDocuments()}
            disabled={!hasSupplierId || loadingList}
          >
            {loadingList ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {!hasSupplierId && (
        <div className="sg-doc-banner sg-doc-banner-warning" role="alert">
          <span>Select a supplier first to view and upload compliance documents.</span>
        </div>
      )}

      {listError && (
        <div className="sg-doc-banner sg-doc-banner-error" role="alert">
          <span>{listError}</span>
          <button
            type="button"
            className="sg-doc-dismiss"
            onClick={() => setListError('')}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {banner && (
        <div
          className={`sg-doc-banner ${
            banner.type === 'success' ? 'sg-doc-banner-success' : 'sg-doc-banner-error'
          }`}
          role={banner.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <span>{banner.text}</span>
          <button
            type="button"
            className="sg-doc-dismiss"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      <div className="sg-doc-grid">
        {documents.map((doc) => {
          const statusStyle = STATUS_STYLES[doc.status] || STATUS_STYLES.Missing;
          const slotState = uploadStateByType[doc.docType] || {};
          const hasExisting = doc.status !== 'Missing';
          const isReplaceActive = replaceModeType === doc.docType;
          const showDropzone = !hasExisting || isReplaceActive;
          const isDragActive = dragActiveType === doc.docType;
          const isDisabled = !hasSupplierId || Boolean(slotState.uploading);

          return (
            <article key={doc.docType} className="sg-doc-card">
              <div>
                <div className="sg-doc-card-head">
                  <div>
                    <h3 className="sg-doc-card-title">{doc.docLabel}</h3>
                    <p className="sg-doc-card-desc">{doc.description}</p>
                  </div>
                  <span
                    className="sg-doc-badge"
                    style={{
                      backgroundColor: statusStyle.bg,
                      color: statusStyle.color,
                      border: `1px solid ${statusStyle.border}`,
                    }}
                  >
                    {statusStyle.label}
                  </span>
                </div>
              </div>

              {hasExisting && (
                <div className="sg-doc-meta">
                  <div className="sg-doc-meta-row">
                    <span>File</span>
                    <span className="sg-doc-meta-name" title={doc.originalName || ''}>
                      {doc.originalName || 'Uploaded file'}
                    </span>
                  </div>
                  <div className="sg-doc-meta-row">
                    <span>Size</span>
                    <span>{formatBytes(doc.sizeBytes)}</span>
                  </div>
                  <div className="sg-doc-meta-row">
                    <span>Uploaded</span>
                    <span>{formatDate(doc.createdAt)}</span>
                  </div>
                </div>
              )}

              {showDropzone && (
                <div>
                  {doc.status === 'Verified' && (
                    <p className="sg-doc-note" style={{ marginBottom: 8 }}>
                      Replacing a Verified document will reset its status to Uploaded for
                      re-verification.
                    </p>
                  )}
                  <div
                    role="button"
                    tabIndex={isDisabled ? -1 : 0}
                    aria-disabled={isDisabled}
                    className={`sg-doc-dropzone ${isDragActive ? 'sg-doc-dropzone-active' : ''} ${
                      isDisabled ? 'sg-doc-dropzone-disabled' : ''
                    }`}
                    onClick={() => {
                      if (!isDisabled) {
                        fileInputRefs.current[doc.docType]?.click();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (!isDisabled && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        fileInputRefs.current[doc.docType]?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!isDisabled) setDragActiveType(doc.docType);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      setDragActiveType(null);
                    }}
                    onDrop={(e) => {
                      if (!isDisabled) {
                        handleDrop(doc.docType, hasExisting, e);
                      } else {
                        e.preventDefault();
                      }
                    }}
                  >
                    <input
                      ref={(el) => {
                        fileInputRefs.current[doc.docType] = el;
                      }}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      style={{ display: 'none' }}
                      disabled={isDisabled}
                      onChange={(e) => handleFileInputChange(doc.docType, hasExisting, e)}
                    />
                    <p className="sg-doc-dropzone-main">
                      {slotState.uploading
                        ? `Uploading... ${slotState.progress}%`
                        : hasExisting
                        ? 'Drop replacement file here or click to browse'
                        : 'Drag & drop file here or click to select'}
                    </p>
                    <p className="sg-doc-dropzone-sub">PDF, JPG, JPEG, PNG · Max 5 MB</p>
                  </div>
                </div>
              )}

              {slotState.uploading && (
                <div
                  className="sg-doc-progress-wrap"
                  role="progressbar"
                  aria-valuenow={slotState.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="sg-doc-progress-bar"
                    style={{ width: `${slotState.progress}%` }}
                  />
                </div>
              )}

              {slotState.error && (
                <p className="sg-doc-inline-msg sg-doc-inline-err" role="alert">
                  {slotState.error}
                </p>
              )}

              {slotState.success && (
                <p className="sg-doc-inline-msg sg-doc-inline-ok" role="status">
                  {slotState.success}
                </p>
              )}

              <div className="sg-doc-actions">
                {!hasExisting ? (
                  <button
                    type="button"
                    className="sg-doc-btn sg-doc-btn-primary"
                    disabled={isDisabled}
                    onClick={() => fileInputRefs.current[doc.docType]?.click()}
                  >
                    {slotState.uploading ? 'Uploading...' : 'Select File'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="sg-doc-btn"
                      disabled={isDisabled}
                      onClick={() =>
                        setReplaceModeType(isReplaceActive ? null : doc.docType)
                      }
                    >
                      {isReplaceActive ? 'Cancel Replace' : 'Replace Document'}
                    </button>
                    {isReplaceActive && (
                      <button
                        type="button"
                        className="sg-doc-btn sg-doc-btn-primary"
                        disabled={isDisabled}
                        onClick={() => fileInputRefs.current[doc.docType]?.click()}
                      >
                        Choose Replacement File
                      </button>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
