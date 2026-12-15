import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ShieldCheck,
  LayoutDashboard,
  Building2,
  Search,
  Plus,
  LogOut,
  Bell,
  ChevronRight,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Clock3,
  X,
  FileCheck2,
  Activity,
  ArrowUpRight,
  RotateCcw,
  Download,
  Sparkles,
  Menu,
} from "lucide-react";
import DocumentUpload from "./components/DocumentUpload.jsx";
import "./style.css";

const CATEGORIES = [
  "Precision parts",
  "Raw materials",
  "Electronic components",
  "Polymer components",
  "Fasteners",
  "Other",
];

const INITIAL_FILTERS = {
  query: "",
  category: "All categories",
  risk: "All risks",
  status: "All statuses",
};

const initialForm = {
  name: "",
  contactName: "",
  email: "",
  phone: "",
  registrationNumber: "",
  category: "Precision parts",
  location: "",
  gstSubmitted: false,
  licenceSubmitted: false,
  certificationsSubmitted: false,
  deliveryScore: 80,
  qualityComplaints: 0,
  financialStability: "Moderate",
  complianceStatus: "Under review",
};

function readStoredSession() {
  const token = localStorage.getItem("sg_token");
  if (!token) {
    localStorage.removeItem("sg_user");
    return { token: null, user: null };
  }
  try {
    const rawUser = localStorage.getItem("sg_user");
    if (!rawUser) return { token, user: null };
    const parsed = JSON.parse(rawUser);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !parsed.email) {
      localStorage.removeItem("sg_user");
      return { token, user: null };
    }
    return { token, user: parsed };
  } catch {
    localStorage.removeItem("sg_user");
    return { token, user: null };
  }
}

function clearStoredSession() {
  localStorage.removeItem("sg_token");
  localStorage.removeItem("sg_user");
}

function toEditableForm(supplier) {
  return {
    name: supplier?.name ?? "",
    contactName: supplier?.contactName ?? "",
    email: supplier?.email ?? "",
    phone: supplier?.phone ?? "",
    registrationNumber: supplier?.registrationNumber ?? "",
    category: supplier?.category || "Precision parts",
    location: supplier?.location ?? "",
    gstSubmitted: Boolean(supplier?.gstSubmitted),
    licenceSubmitted: Boolean(supplier?.licenceSubmitted),
    certificationsSubmitted: Boolean(supplier?.certificationsSubmitted),
    deliveryScore: supplier?.deliveryScore ?? 80,
    qualityComplaints: supplier?.qualityComplaints ?? 0,
    financialStability: supplier?.financialStability || "Moderate",
    complianceStatus: supplier?.complianceStatus || "Under review",
  };
}

function buildSupplierPayload(form) {
  return {
    name: String(form.name ?? "").trim(),
    contactName: String(form.contactName ?? "").trim(),
    email: String(form.email ?? "").trim(),
    phone: String(form.phone ?? "").trim(),
    registrationNumber: String(form.registrationNumber ?? "").trim(),
    category: String(form.category ?? "").trim(),
    location: String(form.location ?? "").trim(),
    gstSubmitted: Boolean(form.gstSubmitted),
    licenceSubmitted: Boolean(form.licenceSubmitted),
    certificationsSubmitted: Boolean(form.certificationsSubmitted),
    deliveryScore: Number(form.deliveryScore),
    qualityComplaints: Number(form.qualityComplaints),
    financialStability: form.financialStability,
    complianceStatus: form.complianceStatus,
  };
}

function validateSupplierForm(form) {
  const errors = {};
  if (!String(form.name ?? "").trim()) {
    errors.name = "Supplier name is required.";
  }
  if (!String(form.registrationNumber ?? "").trim()) {
    errors.registrationNumber = "Registration number is required.";
  }
  if (!String(form.category ?? "").trim()) {
    errors.category = "Business category is required.";
  }
  const email = String(form.email ?? "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  const rawDelivery = String(form.deliveryScore ?? "").trim();
  const delivery = Number(rawDelivery);
  if (!rawDelivery || !Number.isFinite(delivery) || delivery < 0 || delivery > 100) {
    errors.deliveryScore = "Delivery performance must be a number from 0 to 100.";
  }
  const rawComplaints = String(form.qualityComplaints ?? "").trim();
  const complaints = Number(rawComplaints);
  if (!rawComplaints || !Number.isInteger(complaints) || complaints < 0) {
    errors.qualityComplaints = "Quality complaints must be a non-negative whole number.";
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

function hasActiveFilters(filters) {
  return Boolean(
    filters.query.trim() ||
      filters.category !== INITIAL_FILTERS.category ||
      filters.risk !== INITIAL_FILTERS.risk ||
      filters.status !== INITIAL_FILTERS.status
  );
}

function buildFilterUrl(filters) {
  const params = new URLSearchParams({
    q: filters.query.trim(),
    category: filters.category,
    risk: filters.risk,
    status: filters.status,
  });
  return `/suppliers?${params.toString()}`;
}

function formatAuditTimestamp(raw) {
  if (typeof raw !== "string") return { label: "—", iso: "" };
  const trimmed = raw.trim();
  if (!trimmed) return { label: "—", iso: "" };

  let normalized = trimmed;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(trimmed)) {
    normalized = `${trimmed.replace(" ", "T")}Z`;
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(trimmed)) {
    normalized = `${trimmed}Z`;
  }

  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return { label: "—", iso: "" };
  }

  return {
    label: parsed.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }),
    iso: parsed.toISOString(),
  };
}

function buildRiskBreakdown(s) {
  const missingDocs = [
    !s.gstSubmitted && "GST registration",
    !s.licenceSubmitted && "Business licence",
    !s.certificationsSubmitted && "Required certifications",
  ].filter(Boolean);
  const docPoints = Math.min(30, missingDocs.length * 10);

  const complaints = Number(s.qualityComplaints);
  const validComplaints =
    s.qualityComplaints !== "" &&
    s.qualityComplaints !== null &&
    typeof s.qualityComplaints !== "boolean" &&
    Number.isInteger(complaints) &&
    complaints >= 0;
  const qualityPoints = validComplaints ? Math.min(25, complaints * 8) : 25;

  const delivery = Number(s.deliveryScore);
  const validDelivery =
    s.deliveryScore !== "" &&
    s.deliveryScore !== null &&
    typeof s.deliveryScore !== "boolean" &&
    Number.isFinite(delivery) &&
    delivery >= 0 &&
    delivery <= 100;
  const deliveryPoints = !validDelivery
    ? 20
    : delivery >= 90
    ? 0
    : delivery >= 75
    ? 8
    : delivery >= 60
    ? 14
    : 20;

  const financial = s.financialStability;
  const validFinancial = ["Good", "Moderate", "Poor"].includes(financial);
  const financialPoints = !validFinancial
    ? 15
    : financial === "Poor"
    ? 15
    : financial === "Moderate"
    ? 8
    : 0;

  const compliance = s.complianceStatus;
  const validCompliance = ["Compliant", "Under review", "Non-compliant"].includes(compliance);
  const compliancePoints = !validCompliance
    ? 10
    : compliance === "Non-compliant"
    ? 10
    : compliance === "Under review"
    ? 5
    : 0;

  return {
    missingDocs,
    dimensions: [
      {
        key: "documents",
        label: "Mandatory document flags",
        points: docPoints,
        max: 30,
        tone: missingDocs.length > 0 ? "high" : "low",
        detail:
          missingDocs.length === 0
            ? "All 3 mandatory documents marked submitted (0 pts)."
            : `${missingDocs.length} missing (${missingDocs.join(", ")}): +10 pts each; triggers High-risk override.`,
      },
      {
        key: "quality",
        label: "Quality complaints",
        points: qualityPoints,
        max: 25,
        tone: !validComplaints || complaints >= 3 ? "high" : complaints > 0 ? "medium" : "low",
        detail: !validComplaints
          ? "Invalid complaint count (+25 pts; manual review required)."
          : complaints === 0
          ? "0 complaints recorded (0 pts)."
          : `${complaints} complaint(s) × 8 pts (capped at 25).`,
      },
      {
        key: "delivery",
        label: "Delivery performance",
        points: deliveryPoints,
        max: 20,
        tone: !validDelivery || delivery < 75 ? "high" : delivery < 90 ? "medium" : "low",
        detail: !validDelivery
          ? "Invalid delivery score (+20 pts; manual review required)."
          : delivery >= 90
          ? `${delivery}% on-time (≥ 90% target = 0 pts).`
          : delivery >= 75
          ? `${delivery}% on-time (75–89% band = +8 pts).`
          : delivery >= 60
          ? `${delivery}% on-time (60–74% band = +14 pts).`
          : `${delivery}% on-time (< 60% band = +20 pts).`,
      },
      {
        key: "financial",
        label: "Financial status",
        points: financialPoints,
        max: 15,
        tone:
          !validFinancial || financial === "Poor"
            ? "high"
            : financial === "Moderate"
            ? "medium"
            : "low",
        detail: !validFinancial
          ? "Unrecognised financial status (+15 pts; manual review)."
          : `${financial} (${financialPoints} pts).`,
      },
      {
        key: "compliance",
        label: "Compliance status",
        points: compliancePoints,
        max: 10,
        tone:
          !validCompliance || compliance === "Non-compliant"
            ? "high"
            : compliance === "Under review"
            ? "medium"
            : "low",
        detail: !validCompliance
          ? "Unrecognised compliance status (+10 pts; manual review)."
          : `${compliance} (${compliancePoints} pts).`,
      },
    ],
  };
}

function sanitizeDownloadFilename(name, fallbackType = "document") {
  const raw = typeof name === "string" ? name.trim() : "";
  const cleaned = raw.replace(/[\\/:*?"<>|\x00-\x1f]+/g, "_");
  return cleaned || `${fallbackType || "document"}.pdf`;
}

function normalizeAiResponse(raw, fallbackRecommendation) {
  const data = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const explanation =
    typeof data.explanation === "string" && data.explanation.trim()
      ? data.explanation.trim()
      : "No narrative explanation was returned by the explanation service.";
  const keyFactors = Array.isArray(data.keyFactors)
    ? data.keyFactors
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => item.trim())
    : [];
  const recommendedAction =
    typeof data.recommendedAction === "string" && data.recommendedAction.trim()
      ? data.recommendedAction.trim()
      : fallbackRecommendation || "Review the deterministic assessment details before deciding.";
  const source = data.source === "gemini" ? "gemini" : "rules-fallback";
  const model =
    typeof data.model === "string" && data.model.trim() ? data.model.trim() : null;

  return { explanation, keyFactors, recommendedAction, source, model };
}

function getDashboardGreeting(now = new Date()) {
  const hour = now.getHours();
  const salutation =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return {
    eyebrow: `${dateLabel.toUpperCase()} · PROCUREMENT INTELLIGENCE`,
    heading: `${salutation}. Here's your supplier pulse.`,
  };
}

function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "SG";
  return parts
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function App() {
  const [user, setUser] = useState(null);
  const [authToken, setAuthToken] = useState(() => readStoredSession().token);
  const [authChecking, setAuthChecking] = useState(() => Boolean(readStoredSession().token));
  const [loginError, setLoginError] = useState("");
  const [page, setPage] = useState("dashboard");
  const [dashboardSuppliers, setDashboardSuppliers] = useState([]);
  const [directorySuppliers, setDirectorySuppliers] = useState([]);
  const [stats, setStats] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detailOrigin, setDetailOrigin] = useState("dashboard");
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const toastTimerRef = useRef(null);
  const directoryAbortRef = useRef(null);
  const refreshAbortRef = useRef(null);
  const aiCacheRef = useRef(new Map());
  const notifRef = useRef(null);
  const mobileMenuBtnRef = useRef(null);
  const mobileDrawerCloseRef = useRef(null);
  const wasMobileNavOpenRef = useRef(false);
  const lastFilterKeyRef = useRef(null);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const notify = useCallback((text, type = "success") => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ type, text });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const resetSessionAndUi = useCallback((nextLoginError = "") => {
    if (refreshAbortRef.current) {
      refreshAbortRef.current.abort();
      refreshAbortRef.current = null;
    }
    if (directoryAbortRef.current) {
      directoryAbortRef.current.abort();
      directoryAbortRef.current = null;
    }
    clearStoredSession();
    lastFilterKeyRef.current = null;
    aiCacheRef.current.clear();
    setAuthToken(null);
    setUser(null);
    setPage("dashboard");
    setDashboardSuppliers([]);
    setDirectorySuppliers([]);
    setStats(null);
    setSelected(null);
    setDetailOrigin("dashboard");
    setHistoryRefreshKey(0);
    setDecisionBusy(false);
    setFilters(INITIAL_FILTERS);
    setDashboardLoading(false);
    setDashboardError("");
    setDirectoryLoading(false);
    setDirectoryError("");
    setModalOpen(false);
    setEditingSupplier(null);
    setForm(initialForm);
    setFormError("");
    setFieldErrors({});
    setBusy(false);
    setMobileNavOpen(false);
    setNotifOpen(false);
    setLoginError(nextLoginError);
  }, []);

  const api = useCallback(
    async (path, options = {}) => {
      const { skipAuth = false, skipAuthRedirect = false, headers = {}, ...rest } = options;
      const token = skipAuth ? null : localStorage.getItem("sg_token");
      const res = await fetch(`/api${path}`, {
        ...rest,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 && !skipAuthRedirect) {
        resetSessionAndUi(data.error || "Please sign in again.");
        const authErr = new Error(data.error || "Please sign in again.");
        authErr.status = 401;
        authErr.isAuthError = true;
        throw authErr;
      }
      if (!res.ok) {
        const err = new Error(data.error || "Something went wrong");
        err.status = res.status;
        throw err;
      }
      return data;
    },
    [resetSessionAndUi]
  );

  const loadDirectory = useCallback(
    async (activeFilters) => {
      if (directoryAbortRef.current) {
        directoryAbortRef.current.abort();
      }
      const controller = new AbortController();
      directoryAbortRef.current = controller;
      setDirectoryLoading(true);
      setDirectoryError("");
      try {
        const rows = await api(buildFilterUrl(activeFilters), { signal: controller.signal });
        if (controller.signal.aborted) return;
        setDirectorySuppliers(rows);
      } catch (err) {
        if (err.name === "AbortError" || err.isAuthError) return;
        setDirectoryError(err.message || "Failed to load suppliers.");
      } finally {
        if (directoryAbortRef.current === controller) {
          directoryAbortRef.current = null;
          setDirectoryLoading(false);
        }
      }
    },
    [api]
  );

  const refresh = useCallback(
    async (selectedIdOverride = null) => {
      if (refreshAbortRef.current) {
        refreshAbortRef.current.abort();
      }
      const controller = new AbortController();
      refreshAbortRef.current = controller;
      const currentFilters = filtersRef.current;
      const filtersActive = hasActiveFilters(currentFilters);

      setDashboardLoading(true);
      setDashboardError("");
      if (filtersActive) {
        setDirectoryLoading(true);
        setDirectoryError("");
      }

      try {
        const requests = [
          api("/suppliers", { signal: controller.signal }),
          api("/dashboard", { signal: controller.signal }),
        ];
        if (filtersActive) {
          requests.push(api(buildFilterUrl(currentFilters), { signal: controller.signal }));
        }
        const [allRows, dashStats, filteredRows] = await Promise.all(requests);
        if (controller.signal.aborted) return;

        setDashboardSuppliers(allRows);
        setStats(dashStats);
        setDirectorySuppliers(filtersActive ? filteredRows : allRows);
        lastFilterKeyRef.current = JSON.stringify(currentFilters);

        const targetId = selectedIdOverride ?? selected?.id ?? null;
        if (targetId !== null) {
          setSelected(allRows.find((item) => item.id === targetId) || null);
        }
      } catch (err) {
        if (err.name === "AbortError" || err.isAuthError) return;
        const msg = err.message || "Failed to refresh dashboard data.";
        setDashboardError(msg);
        if (filtersActive) {
          setDirectoryError(msg);
        }
        notify(msg, "error");
      } finally {
        if (refreshAbortRef.current === controller) {
          refreshAbortRef.current = null;
          setDashboardLoading(false);
          if (filtersActive) {
            setDirectoryLoading(false);
          }
        }
      }
    },
    [api, notify, selected?.id]
  );

  // Cleanup timers and requests on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (directoryAbortRef.current) directoryAbortRef.current.abort();
      if (refreshAbortRef.current) refreshAbortRef.current.abort();
    };
  }, []);

  // Validate stored session on startup via GET /api/me
  useEffect(() => {
    const { token } = readStoredSession();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setAuthChecking(true);

    api("/me", { signal: controller.signal, skipAuthRedirect: true })
      .then((data) => {
        if (!active) return;
        if (data?.user && typeof data.user === "object") {
          localStorage.setItem("sg_user", JSON.stringify(data.user));
          setUser(data.user);
          setLoginError("");
        } else {
          resetSessionAndUi("Session validation failed. Please sign in again.");
        }
      })
      .catch((err) => {
        if (!active || err.name === "AbortError") return;
        const msg =
          err.status === 401
            ? err.message || "Session expired. Please sign in again."
            : "Unable to verify saved session. Please sign in again.";
        resetSessionAndUi(msg);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [api, resetSessionAndUi]);

  // Mobile drawer: lock background scroll, manage focus, close on Escape or desktop resize (>720px)
  useEffect(() => {
    if (!mobileNavOpen) {
      if (wasMobileNavOpenRef.current) {
        wasMobileNavOpenRef.current = false;
        const trigger = mobileMenuBtnRef.current;
        if (trigger && document.body.contains(trigger) && trigger.offsetParent !== null) {
          trigger.focus();
        }
      }
      return;
    }

    wasMobileNavOpenRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const closeIfDesktop = () => {
      if (window.innerWidth > 720) {
        setMobileNavOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileNavOpen(false);
      }
    };

    closeIfDesktop();
    if (window.innerWidth <= 720) {
      mobileDrawerCloseRef.current?.focus();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", closeIfDesktop);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", closeIfDesktop);
    };
  }, [mobileNavOpen]);

  // Notification popover: close on outside click or Escape
  useEffect(() => {
    if (!notifOpen) return;
    const onMouseDown = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen]);

  const notificationItems = useMemo(() => {
    const items = [];
    for (const s of dashboardSuppliers) {
      const isHigh = s.risk === "High";
      const isPending = s.status === "Pending" || s.status === "Documents requested";
      if (!isHigh && !isPending) continue;
      items.push({
        supplier: s,
        isHigh,
        isPending,
        summary: isHigh
          ? `High risk (${s.score}) · ${s.status}`
          : `${s.status} · Risk score ${s.score}`,
      });
    }
    items.sort(
      (a, b) => Number(b.isHigh) - Number(a.isHigh) || b.supplier.score - a.supplier.score
    );
    return items;
  }, [dashboardSuppliers]);

  // Initial workspace load once authenticated (runs once per authenticated session)
  useEffect(() => {
    if (!user) return;
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Debounced directory filtering (independent of dashboard suppliers)
  useEffect(() => {
    if (!user) return;
    const nextKey = JSON.stringify(filters);
    if (lastFilterKeyRef.current === null || nextKey === lastFilterKeyRef.current) {
      return;
    }
    const timer = setTimeout(() => {
      lastFilterKeyRef.current = nextKey;
      loadDirectory(filters);
    }, 180);
    return () => clearTimeout(timer);
  }, [user, filters, loadDirectory]);

  async function login(email, password) {
    setBusy(true);
    setLoginError("");
    try {
      const data = await api("/login", {
        method: "POST",
        skipAuth: true,
        skipAuthRedirect: true,
        body: JSON.stringify({ email: email.trim(), password }),
      });
      localStorage.setItem("sg_token", data.token);
      localStorage.setItem("sg_user", JSON.stringify(data.user));
      lastFilterKeyRef.current = null;
      setAuthToken(data.token);
      setFilters(INITIAL_FILTERS);
      setPage("dashboard");
      setSelected(null);
      setUser(data.user);
    } catch (err) {
      setLoginError(err.message || "Invalid email or password.");
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    dismissToast();
    resetSessionAndUi("");
  }

  function openAddModal() {
    setMobileNavOpen(false);
    setNotifOpen(false);
    setEditingSupplier(null);
    setForm(initialForm);
    setFormError("");
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEditModal(supplier) {
    setMobileNavOpen(false);
    setNotifOpen(false);
    setEditingSupplier(supplier);
    setForm(toEditableForm(supplier));
    setFormError("");
    setFieldErrors({});
    setModalOpen(true);
  }

  function closeModal() {
    if (busy) return;
    setModalOpen(false);
    setEditingSupplier(null);
    setFormError("");
    setFieldErrors({});
  }

  async function saveSupplier(e) {
    e.preventDefault();
    const validation = validateSupplierForm(form);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setFormError("Please fix the highlighted fields before saving.");
      return;
    }

    setBusy(true);
    setFormError("");
    setFieldErrors({});
    const payload = buildSupplierPayload(form);
    const isEditing = Boolean(editingSupplier?.id);

    try {
      if (isEditing) {
        const previousStatus = editingSupplier.status;
        const updated = await api(`/suppliers/${editingSupplier.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setModalOpen(false);
        setEditingSupplier(null);
        setForm(initialForm);
        setSelected(updated);
        setHistoryRefreshKey((prev) => prev + 1);
        await refresh(updated.id);

        if (previousStatus === "Approved" && updated.status === "Pending" && updated.risk === "High") {
          notify(
            "Supplier updated. Approval was automatically revoked to Pending because risk is now High.",
            "warning"
          );
        } else {
          notify("Supplier assessment updated.", "success");
        }
      } else {
        const created = await api("/suppliers", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setModalOpen(false);
        setForm(initialForm);
        setDetailOrigin("suppliers");
        setSelected(created);
        setPage("suppliers");
        await refresh(created.id);
        notify("Supplier registered and assessed.", "success");
      }
    } catch (err) {
      if (err.isAuthError) return;
      setFormError(err.message || "Unable to save supplier.");
    } finally {
      setBusy(false);
    }
  }

  async function decision(action, noteInput = "") {
    if (!selected || decisionBusy) return false;
    const trimmed = String(noteInput ?? "").trim();
    const note =
      trimmed ||
      (action === "Documents requested"
        ? "Please submit the missing documents and evidence."
        : "");

    setDecisionBusy(true);
    try {
      const updated = await api(`/suppliers/${selected.id}/decision`, {
        method: "POST",
        body: JSON.stringify({ action, note }),
      });
      setSelected(updated);
      setHistoryRefreshKey((prev) => prev + 1);
      await refresh(updated.id);
      notify(`Supplier marked ${action.toLowerCase()}.`, "success");
      return true;
    } catch (err) {
      if (!err.isAuthError) {
        notify(err.message || "Unable to record decision.", "error");
      }
      throw err;
    } finally {
      setDecisionBusy(false);
    }
  }

  async function updateEvidenceFlag(flagKey, nextValue) {
    if (!selected) return;
    const previousStatus = selected.status;
    const updated = await api(`/suppliers/${selected.id}`, {
      method: "PATCH",
      body: JSON.stringify({ [flagKey]: Boolean(nextValue) }),
    });
    setSelected(updated);
    setHistoryRefreshKey((prev) => prev + 1);
    await refresh(updated.id);

    if (previousStatus === "Approved" && updated.status === "Pending" && updated.risk === "High") {
      notify(
        "Risk evidence flag updated. Approval was automatically revoked to Pending because risk is now High.",
        "warning"
      );
    } else {
      notify("Risk evidence flag updated and risk score recalculated.", "success");
    }
    return updated;
  }

  function openSupplier(supplier, origin) {
    setDetailOrigin(origin);
    setSelected(supplier);
  }

  function closeDetail() {
    setSelected(null);
    setPage(detailOrigin);
  }

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  if (authChecking) {
    return (
      <div className="session-screen" role="status" aria-live="polite">
        <div className="session-card">
          <div className="brand-icon">
            <ShieldCheck size={22} />
          </div>
          <b>SupplyGuard</b>
          <p className="muted">Verifying your workspace session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Login
        onLogin={login}
        busy={busy}
        error={loginError}
        onClearError={() => setLoginError("")}
      />
    );
  }

  const userInitials = getInitials(user.name);
  const filtersActive = hasActiveFilters(filters);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={22} />
          </div>
          <div>
            <b>SupplyGuard</b>
            <small>PROCUREMENT INTELLIGENCE</small>
          </div>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <button
          type="button"
          className={`nav-item ${page === "dashboard" ? "active" : ""}`}
          onClick={() => {
            setPage("dashboard");
            setSelected(null);
            setMobileNavOpen(false);
          }}
        >
          <LayoutDashboard size={18} /> Overview
        </button>
        <button
          type="button"
          className={`nav-item ${page === "suppliers" ? "active" : ""}`}
          onClick={() => {
            setPage("suppliers");
            setSelected(null);
            setMobileNavOpen(false);
          }}
        >
          <Building2 size={18} /> Suppliers <span className="nav-count">{stats?.total ?? 0}</span>
        </button>
        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">{userInitials}</div>
            <div className="user-meta">
              <b>{user.name}</b>
              <small>{user.role === "admin" ? "Administrator" : "Procurement manager"}</small>
            </div>
            <button
              type="button"
              className="icon-button"
              title="Sign out"
              aria-label="Sign out"
              onClick={logout}
            >
              <LogOut size={17} />
            </button>
          </div>
          <div className="sidebar-foot">SUPPLYGUARD • DEMO ENVIRONMENT</div>
        </div>
      </aside>

      {mobileNavOpen && (
        <div
          className="mobile-drawer-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside
            id="mobile-nav-drawer"
            className="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Workspace navigation"
          >
            <div className="mobile-drawer-head">
              <div className="brand">
                <div className="brand-icon">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <b>SupplyGuard</b>
                  <small>PROCUREMENT INTELLIGENCE</small>
                </div>
              </div>
              <button
                ref={mobileDrawerCloseRef}
                type="button"
                className="icon-button drawer-close-btn"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="workspace-label">WORKSPACE</div>
            <nav aria-label="Mobile workspace navigation">
              <button
                type="button"
                className={`nav-item ${page === "dashboard" ? "active" : ""}`}
                onClick={() => {
                  setPage("dashboard");
                  setSelected(null);
                  setMobileNavOpen(false);
                }}
              >
                <LayoutDashboard size={18} /> Overview
              </button>
              <button
                type="button"
                className={`nav-item ${page === "suppliers" ? "active" : ""}`}
                onClick={() => {
                  setPage("suppliers");
                  setSelected(null);
                  setMobileNavOpen(false);
                }}
              >
                <Building2 size={18} /> Suppliers{" "}
                <span className="nav-count">{stats?.total ?? 0}</span>
              </button>
            </nav>

            <div className="mobile-drawer-bottom">
              <div className="user-card">
                <div className="avatar">{userInitials}</div>
                <div className="user-meta">
                  <b>{user.name}</b>
                  <small>{user.role === "admin" ? "Administrator" : "Procurement manager"}</small>
                </div>
              </div>
              <button
                type="button"
                className="drawer-signout-btn"
                onClick={() => {
                  setMobileNavOpen(false);
                  logout();
                }}
              >
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              ref={mobileMenuBtnRef}
              type="button"
              className="icon-button mobile-menu-btn"
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div>
              <div className="eyebrow">PROCUREMENT / {page.toUpperCase()}</div>
              <h1>
                {selected
                  ? "Supplier profile"
                  : page === "dashboard"
                  ? "Overview"
                  : "Supplier directory"}
              </h1>
            </div>
          </div>
          <div className="top-actions">
            <span className="live-pill">
              <i aria-hidden="true" /> SYSTEM OPERATIONAL
            </span>
            <div className="notif-wrap" ref={notifRef}>
              <button
                type="button"
                className="icon-button notification"
                aria-label={`Notifications (${notificationItems.length} actionable)`}
                aria-expanded={notifOpen}
                aria-controls="notifications-popover"
                aria-haspopup="dialog"
                onClick={() => setNotifOpen((prev) => !prev)}
              >
                <Bell size={18} />
                {notificationItems.length > 0 && <i aria-hidden="true" />}
              </button>
              {notifOpen && (
                <div
                  id="notifications-popover"
                  className="notif-popover"
                  role="dialog"
                  aria-label="Actionable supplier alerts"
                >
                  <div className="notif-popover-head">
                    <b>Actionable suppliers</b>
                    <span className="count-badge">{notificationItems.length} ITEMS</span>
                  </div>
                  {notificationItems.length === 0 ? (
                    <div className="notif-empty">
                      No high-risk or pending suppliers require action.
                    </div>
                  ) : (
                    <div className="notif-list">
                      {notificationItems.slice(0, 6).map(({ supplier: item, isHigh, summary }) => (
                        <button
                          type="button"
                          className="notif-item"
                          key={item.id}
                          onClick={() => {
                            setNotifOpen(false);
                            openSupplier(
                              item,
                              selected ? detailOrigin : page === "suppliers" ? "suppliers" : "dashboard"
                            );
                          }}
                        >
                          <span className={`notif-dot ${isHigh ? "high" : "pending"}`} aria-hidden="true" />
                          <div className="notif-item-meta">
                            <b>{item.name}</b>
                            <small>{summary}</small>
                          </div>
                          <ChevronRight size={15} />
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="notif-popover-foot">
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() => {
                        setNotifOpen(false);
                        setSelected(null);
                        setPage("suppliers");
                      }}
                    >
                      View supplier directory <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="top-avatar" aria-label={user.name} title={user.name}>
              {userInitials}
            </div>
          </div>
        </header>

        <div className="content">
          {selected ? (
            <SupplierDetail
              supplier={selected}
              userRole={user.role}
              authToken={authToken}
              origin={detailOrigin}
              historyRefreshKey={historyRefreshKey}
              decisionBusy={decisionBusy}
              aiCache={aiCacheRef.current}
              api={api}
              notify={notify}
              onUnauthorized={() => resetSessionAndUi("Please sign in again.")}
              onUpdateEvidenceFlag={updateEvidenceFlag}
              onBack={closeDetail}
              onDecision={decision}
              onEdit={() => openEditModal(selected)}
            />
          ) : page === "dashboard" ? (
            <Dashboard
              stats={stats}
              suppliers={dashboardSuppliers}
              loading={dashboardLoading}
              error={dashboardError}
              onRetry={() => refresh()}
              onOpen={(s) => openSupplier(s, "dashboard")}
              onAll={() => setPage("suppliers")}
            />
          ) : (
            <SupplierList
              suppliers={directorySuppliers}
              totalCount={stats?.total ?? dashboardSuppliers.length}
              filters={filters}
              filtersActive={filtersActive}
              loading={directoryLoading}
              error={directoryError}
              onFilterChange={updateFilter}
              onClearFilters={clearFilters}
              onRetry={() => loadDirectory(filters)}
              onOpen={(s) => openSupplier(s, "suppliers")}
              onAdd={openAddModal}
            />
          )}
        </div>
      </main>

      {modalOpen && (
        <SupplierModal
          isEditing={Boolean(editingSupplier?.id)}
          form={form}
          setForm={setForm}
          formError={formError}
          fieldErrors={fieldErrors}
          setFieldErrors={setFieldErrors}
          onClose={closeModal}
          onSubmit={saveSupplier}
          busy={busy}
        />
      )}

      {toast && (
        <div
          className={`toast toast-${toast.type}`}
          role={toast.type === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          {toast.type === "error" ? (
            <AlertCircle size={17} />
          ) : toast.type === "warning" ? (
            <AlertTriangle size={17} />
          ) : (
            <CheckCircle2 size={17} />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            className="toast-close"
            onClick={dismissToast}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function Login({ onLogin, busy, error, onClearError }) {
  const [email, setEmail] = useState("admin@supplyguard.demo");
  const [password, setPassword] = useState("demo1234");
  const [localError, setLocalError] = useState("");

  const activeError = localError || error;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setLocalError("Please enter both your work email and password.");
      return;
    }
    setLocalError("");
    onLogin(email, password);
  };

  return (
    <div className="login-page">
      <div className="login-art">
        <div className="login-brand">
          <div className="brand-icon">
            <ShieldCheck />
          </div>
          <b>SupplyGuard</b>
        </div>
        <div className="art-copy">
          <div className="eyebrow light">INTELLIGENT PROCUREMENT PLATFORM</div>
          <h1>
            Make supplier risk
            <br />
            <em>visible.</em>
          </h1>
          <p>
            One workspace for supplier intelligence, due diligence and confident procurement
            decisions.
          </p>
          <div className="art-stat-row">
            <div>
              <b>360°</b>
              <small>SUPPLIER VISIBILITY</small>
            </div>
            <div>
              <b>AI</b>
              <small>EXPLAINABLE RISK</small>
            </div>
            <div>
              <b>01</b>
              <small>UNIFIED WORKSPACE</small>
            </div>
          </div>
        </div>
        <div className="art-orb orb-one" />
        <div className="art-orb orb-two" />
      </div>

      <div className="login-panel">
        <div className="login-form-wrap">
          <div className="eyebrow">WELCOME BACK</div>
          <h2>Sign in to SupplyGuard</h2>
          <p className="muted">Access your procurement intelligence workspace.</p>

          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="login-email">Work email</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (localError) setLocalError("");
                if (error) onClearError();
              }}
              required
            />
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (localError) setLocalError("");
                if (error) onClearError();
              }}
              required
            />
            <button className="primary-btn full" disabled={busy}>
              {busy ? "Signing in..." : "Sign in securely"} <ChevronRight size={17} />
            </button>
          </form>

          {activeError && (
            <div className="login-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{activeError}</span>
              <button
                type="button"
                className="banner-dismiss"
                onClick={() => {
                  setLocalError("");
                  onClearError();
                }}
                aria-label="Dismiss login error"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div className="demo-login">
            <b>Demo access</b>
            <span>admin@supplyguard.demo</span>
            <span>Password: demo1234</span>
            <div className="demo-divider" />
            <span>manager@supplyguard.demo • same password</span>
          </div>

          <div className="login-legal">Protected demo workspace · Role-based access</div>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ stats, suppliers, loading, error, onRetry, onOpen, onAll }) {
  const risk = stats?.riskCounts || { Low: 0, Medium: 0, High: 0 };
  const total = stats?.total ?? 0;
  const lowPct = total > 0 ? (risk.Low / total) * 100 : 0;
  const medPct = total > 0 ? (risk.Medium / total) * 100 : 0;
  const greeting = getDashboardGreeting();
  const highRiskList = useMemo(
    () => suppliers.filter((s) => s.risk === "High"),
    [suppliers]
  );

  return (
    <>
      <div className="welcome-row">
        <div>
          <div className="eyebrow">{greeting.eyebrow}</div>
          <h2>{greeting.heading}</h2>
          <p className="muted">A live view of your supplier ecosystem and emerging risk signals.</p>
        </div>
        <button type="button" className="secondary-btn" onClick={onAll}>
          View supplier directory <ArrowUpRight size={16} />
        </button>
      </div>

      {error && (
        <div className="inline-banner error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="secondary-btn compact-btn" onClick={onRetry}>
            <RotateCcw size={13} /> Retry
          </button>
        </div>
      )}

      <div className="metric-grid">
        <Metric
          label="Total suppliers"
          value={stats?.total ?? "—"}
          icon={<Building2 />}
          note="Across all categories"
          tone="blue"
        />
        <Metric
          label="Approved suppliers"
          value={stats?.approved ?? "—"}
          icon={<CheckCircle2 />}
          note="Cleared for procurement"
          tone="green"
        />
        <Metric
          label="Pending review"
          value={stats?.pending ?? "—"}
          icon={<Clock3 />}
          note="Awaiting a decision"
          tone="amber"
        />
        <Metric
          label="High risk suppliers"
          value={stats?.highRisk ?? "—"}
          icon={<AlertTriangle />}
          note="Require attention"
          tone="red"
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel risk-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">RISK DISTRIBUTION</div>
              <h3>Supplier risk landscape</h3>
            </div>
            <span className="subtle-tag">LIVE ASSESSMENT</span>
          </div>
          <div className="risk-visual">
            <div
              className={`donut ${total === 0 ? "empty" : ""}`}
              style={{ "--low": `${lowPct}%`, "--med": `${medPct}%` }}
            >
              <div>
                <b>{total}</b>
                <small>SUPPLIERS</small>
              </div>
            </div>
            <div className="risk-legend">
              <RiskLegend color="green" label="Low risk" value={risk.Low} />
              <RiskLegend color="amber" label="Medium risk" value={risk.Medium} />
              <RiskLegend color="red" label="High risk" value={risk.High} />
            </div>
          </div>
          <div className="risk-foot">
            <ShieldCheck size={16} /> Risk scores are recalculated from supplier evidence and
            performance.
          </div>
        </section>

        <section className="panel attention-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">PRIORITY QUEUE</div>
              <h3>Needs your attention</h3>
            </div>
            <span className="count-badge">{highRiskList.length} FLAGS</span>
          </div>
          <div className="attention-list">
            {loading && !suppliers.length ? (
              <div className="empty-state">Loading priority signals...</div>
            ) : highRiskList.length ? (
              highRiskList.slice(0, 4).map((s) => (
                <button type="button" className="attention-item" key={s.id} onClick={() => onOpen(s)}>
                  <div className="attention-icon">
                    <AlertTriangle size={17} />
                  </div>
                  <div className="attention-meta">
                    <b>{s.name}</b>
                    <small>{s.reasons?.[0]?.text || "Risk review required"}</small>
                  </div>
                  <span className="score-mini">{s.score}</span>
                  <ChevronRight size={16} />
                </button>
              ))
            ) : (
              <div className="empty-state">No high-risk suppliers in this view.</div>
            )}
          </div>
        </section>
      </div>

      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">LATEST ACTIVITY</div>
            <h3>Recently assessed suppliers</h3>
          </div>
          <button type="button" className="text-btn" onClick={onAll}>
            View all <ChevronRight size={15} />
          </button>
        </div>
        {loading && !suppliers.length ? (
          <div className="empty-state">Loading recent assessments...</div>
        ) : (
          <SupplierTable suppliers={suppliers.slice(0, 5)} onOpen={onOpen} />
        )}
      </section>
    </>
  );
}

function Metric({ label, value, icon, note, tone }) {
  return (
    <div className="metric-card">
      <div className={`metric-icon ${tone}`}>{icon}</div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-note">{note}</div>
    </div>
  );
}

function RiskLegend({ color, label, value }) {
  return (
    <div className="legend-row">
      <i className={color} />
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function SupplierList({
  suppliers,
  totalCount,
  filters,
  filtersActive,
  loading,
  error,
  onFilterChange,
  onClearFilters,
  onRetry,
  onOpen,
  onAdd,
}) {
  return (
    <>
      <div className="directory-head">
        <div>
          <div className="eyebrow">SUPPLIER NETWORK</div>
          <h2>
            All suppliers{" "}
            <span className="total-chip">
              {filtersActive ? `${suppliers.length} of ${totalCount}` : suppliers.length}
            </span>
          </h2>
          <p className="muted">Search, assess and manage your supplier relationships.</p>
        </div>
        <button type="button" className="primary-btn" onClick={onAdd}>
          <Plus size={17} /> Add supplier
        </button>
      </div>

      <div className="filter-bar">
        <div className="search-box">
          <Search size={17} />
          <input
            aria-label="Search suppliers"
            placeholder="Search supplier, registration or location..."
            value={filters.query}
            onChange={(e) => onFilterChange("query", e.target.value)}
          />
        </div>
        <select
          aria-label="Filter by category"
          value={filters.category}
          onChange={(e) => onFilterChange("category", e.target.value)}
        >
          <option value="All categories">All categories</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by risk level"
          value={filters.risk}
          onChange={(e) => onFilterChange("risk", e.target.value)}
        >
          <option value="All risks">All risks</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
        </select>
        <select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => onFilterChange("status", e.target.value)}
        >
          <option value="All statuses">All statuses</option>
          <option value="Approved">Approved</option>
          <option value="Pending">Pending</option>
          <option value="Rejected">Rejected</option>
          <option value="Documents requested">Documents requested</option>
        </select>
        {filtersActive && (
          <button type="button" className="secondary-btn filter-clear-btn" onClick={onClearFilters}>
            <X size={14} /> Clear filters
          </button>
        )}
      </div>

      {error && (
        <div className="inline-banner error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="secondary-btn compact-btn" onClick={onRetry}>
            <RotateCcw size={13} /> Retry
          </button>
        </div>
      )}

      <section className="panel table-panel directory-table">
        {loading && (
          <div className="table-loading-bar" role="status" aria-live="polite">
            Updating supplier directory...
          </div>
        )}
        <SupplierTable suppliers={suppliers} onOpen={onOpen} />
        {!loading && !error && !suppliers.length && (
          <div className="empty-state">
            {filtersActive
              ? "No suppliers match these filters."
              : "No suppliers registered yet."}
          </div>
        )}
      </section>
    </>
  );
}

function SupplierTable({ suppliers, onOpen }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>SUPPLIER</th>
            <th>CATEGORY</th>
            <th>RISK SCORE</th>
            <th>RISK LEVEL</th>
            <th>STATUS</th>
            <th>LOCATION</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {suppliers.map((s) => (
            <tr
              key={s.id}
              tabIndex={0}
              role="button"
              aria-label={`Open ${s.name}, ${s.risk} risk, status ${s.status}`}
              onClick={() => onOpen(s)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpen(s);
                }
              }}
            >
              <td>
                <div className="supplier-cell">
                  <div className="supplier-logo">{getInitials(s.name)}</div>
                  <div>
                    <b>{s.name}</b>
                    <small>{s.registrationNumber}</small>
                  </div>
                </div>
              </td>
              <td>{s.category}</td>
              <td>
                <div className="score-cell">
                  <b>{s.score}</b>
                  <div className="score-track">
                    <i style={{ width: `${s.score}%` }} className={s.risk.toLowerCase()} />
                  </div>
                </div>
              </td>
              <td>
                <RiskBadge risk={s.risk} />
              </td>
              <td>
                <StatusBadge status={s.status} />
              </td>
              <td>{s.location}</td>
              <td>
                <ChevronRight size={16} className="row-arrow" aria-hidden="true" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RiskBadge({ risk }) {
  return (
    <span className={`risk-badge ${risk.toLowerCase()}`}>
      <i aria-hidden="true" />
      {risk} risk
    </span>
  );
}

function StatusBadge({ status }) {
  const cls =
    status === "Approved" ? "approved" : status === "Rejected" ? "rejected" : "pending";
  return <span className={`status-badge ${cls}`}>{status}</span>;
}

function SupplierDetail({
  supplier: s,
  userRole,
  authToken,
  origin,
  historyRefreshKey,
  decisionBusy,
  aiCache,
  api,
  notify,
  onUnauthorized,
  onUpdateEvidenceFlag,
  onBack,
  onDecision,
  onEdit,
}) {
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [decisionNote, setDecisionNote] = useState("");
  const [confirmReject, setConfirmReject] = useState(false);
  const [decisionError, setDecisionError] = useState("");
  const [docRefreshTrigger, setDocRefreshTrigger] = useState(0);
  const [docRecords, setDocRecords] = useState([]);
  const [docLoadState, setDocLoadState] = useState("loading");
  const [downloadingIds, setDownloadingIds] = useState({});
  const [verifyingIds, setVerifyingIds] = useState({});
  const [docActionError, setDocActionError] = useState("");
  const [flagBusyKey, setFlagBusyKey] = useState("");
  const [flagError, setFlagError] = useState("");

  const historyAbortRef = useRef(null);
  const blobUrlTimersRef = useRef([]);
  const canReview = userRole === "admin" || userRole === "manager";
  const breakdown = useMemo(() => buildRiskBreakdown(s), [s]);
  const hasMandatoryOverride = s.risk === "High" && s.score < 60;

  const loadHistory = useCallback(async () => {
    if (historyAbortRef.current) {
      historyAbortRef.current.abort();
    }
    const controller = new AbortController();
    historyAbortRef.current = controller;
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const rows = await api(`/suppliers/${s.id}/decisions`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setHistory(Array.isArray(rows) ? rows : []);
    } catch (err) {
      if (err.name === "AbortError" || err.isAuthError) return;
      setHistoryError(err.message || "Failed to load decision history.");
    } finally {
      if (historyAbortRef.current === controller) {
        historyAbortRef.current = null;
        setHistoryLoading(false);
      }
    }
  }, [api, s.id]);

  useEffect(() => {
    setDecisionNote("");
    setConfirmReject(false);
    setDecisionError("");
    setDocRecords([]);
    setDocLoadState("loading");
    setDownloadingIds({});
    setVerifyingIds({});
    setDocActionError("");
    setFlagBusyKey("");
    setFlagError("");
  }, [s.id]);

  useEffect(() => {
    return () => {
      blobUrlTimersRef.current.forEach(({ timer, url }) => {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
      });
      blobUrlTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    loadHistory();
    return () => {
      if (historyAbortRef.current) {
        historyAbortRef.current.abort();
      }
    };
  }, [loadHistory, s.status, s.score, historyRefreshKey]);

  const handleDocumentsLoaded = useCallback(
    (payload) => {
      if (String(payload?.supplierId ?? "") !== String(s.id)) return;
      if (Array.isArray(payload?.documents)) {
        setDocRecords(payload.documents);
        setDocLoadState("loaded");
        setDocActionError("");
      }
    },
    [s.id]
  );

  const handleUploadSuccess = useCallback(
    (payload) => {
      setDocActionError("");
      const docLabel = payload?.document?.docLabel || "Document";
      notify(
        `${docLabel} ${payload?.replaced ? "replaced" : "uploaded"} with status Uploaded (pending verification).`,
        "success"
      );
    },
    [notify]
  );

  const handleDocumentError = useCallback((err) => {
    if (err?.message) {
      setDocActionError(err.message);
    }
    setDocLoadState((prev) => (prev === "loading" ? "error" : prev));
  }, []);

  const retryLoadDocuments = useCallback(() => {
    setDocActionError("");
    setDocLoadState("loading");
    setDocRefreshTrigger((prev) => prev + 1);
  }, []);

  const handleDownloadDocument = async (doc) => {
    if (!doc?.id || downloadingIds[doc.id]) return;
    setDocActionError("");
    setDownloadingIds((prev) => ({ ...prev, [doc.id]: true }));
    try {
      const token = authToken || localStorage.getItem("sg_token");
      const res = await fetch(
        `/api/suppliers/${encodeURIComponent(s.id)}/documents/${encodeURIComponent(doc.id)}/download`,
        {
          method: "GET",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(errPayload.error || `Download failed (HTTP ${res.status}).`);
      }
      const blob = await res.blob();
      const safeName = sanitizeDownloadFilename(doc.originalName, doc.docType);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = safeName;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      const entry = { timer: null, url: objectUrl };
      entry.timer = setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
        blobUrlTimersRef.current = blobUrlTimersRef.current.filter((item) => item !== entry);
      }, 1500);
      blobUrlTimersRef.current.push(entry);
    } catch (err) {
      const msg = err?.message || "Unable to download document.";
      setDocActionError(msg);
      notify(msg, "error");
    } finally {
      setDownloadingIds((prev) => {
        const next = { ...prev };
        delete next[doc.id];
        return next;
      });
    }
  };

  const handleSetDocumentStatus = async (doc, nextStatus) => {
    if (!doc?.id || !canReview || verifyingIds[doc.id]) return;
    if (nextStatus !== "Uploaded" && nextStatus !== "Verified") return;
    setDocActionError("");
    setVerifyingIds((prev) => ({ ...prev, [doc.id]: true }));
    try {
      const updatedDoc = await api(
        `/suppliers/${encodeURIComponent(s.id)}/documents/${encodeURIComponent(doc.id)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      setDocRecords((prev) =>
        prev.map((item) => (item.id === doc.id ? { ...item, ...updatedDoc } : item))
      );
      setDocRefreshTrigger((prev) => prev + 1);
      notify(
        `${doc.docLabel || "Document"} status updated to ${updatedDoc.status}.`,
        "success"
      );
    } catch (err) {
      if (err.isAuthError) return;
      const msg = err?.message || "Unable to update document verification status.";
      setDocActionError(msg);
      notify(msg, "error");
    } finally {
      setVerifyingIds((prev) => {
        const next = { ...prev };
        delete next[doc.id];
        return next;
      });
    }
  };

  const handleToggleFlag = async (flagKey, nextValue) => {
    if (!canReview || flagBusyKey) return;
    setFlagError("");
    setFlagBusyKey(flagKey);
    try {
      await onUpdateEvidenceFlag(flagKey, nextValue);
    } catch (err) {
      if (!err.isAuthError) {
        setFlagError(err?.message || "Unable to update risk evidence flag.");
      }
    } finally {
      setFlagBusyKey("");
    }
  };

  const submitDecision = async (action) => {
    if (decisionBusy || !canReview) return;
    setDecisionError("");
    try {
      const ok = await onDecision(action, decisionNote);
      if (ok) {
        setDecisionNote("");
        setConfirmReject(false);
      }
    } catch (err) {
      if (!err.isAuthError) {
        setDecisionError(err.message || "Unable to record decision.");
      }
    }
  };

  return (
    <>
      <button type="button" className="back-link" onClick={onBack}>
        {origin === "dashboard" ? "← Back to overview" : "← Back to suppliers"}
      </button>

      <div className="detail-title-row">
        <div className="detail-company">
          <div className="supplier-logo big">{getInitials(s.name)}</div>
          <div>
            <h2>{s.name}</h2>
            <p className="muted">
              {s.category} · {s.location}
            </p>
            <span className="registration">{s.registrationNumber}</span>
          </div>
        </div>
        <div className="detail-actions">
          <StatusBadge status={s.status} />
          {canReview && (
            <button type="button" className="secondary-btn" onClick={onEdit}>
              Edit assessment
            </button>
          )}
        </div>
      </div>

      <div className="detail-grid">
        <section className="panel assessment-card">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">INTELLIGENT RISK ASSESSMENT</div>
              <h3>Risk intelligence</h3>
            </div>
            <RiskBadge risk={s.risk} />
          </div>
          <div className="score-display">
            <div className={`score-circle ${s.risk.toLowerCase()}`}>
              <b>{s.score}</b>
              <small>/ 100</small>
            </div>
            <div>
              <h2>{s.risk} risk</h2>
              <p className="muted">
                Authoritative deterministic classification across five screening dimensions (0–29
                Low, 30–59 Medium, 60–100 High).
              </p>
            </div>
          </div>

          {hasMandatoryOverride && (
            <div className="override-callout" role="note">
              <AlertTriangle size={16} />
              <div>
                <b>
                  {breakdown.missingDocs.length > 0
                    ? "Mandatory-document High-risk override"
                    : "Manual-review High-risk override"}
                </b>
                <p>
                  {breakdown.missingDocs.length > 0
                    ? `Although the weighted numerical score is ${s.score}/100 (below 60), missing mandatory documentation (${breakdown.missingDocs.join(
                        ", "
                      )}) automatically classifies this supplier as High risk.`
                    : `Although the numerical score is ${s.score}/100 (below 60), invalid assessment values triggered an automatic High-risk manual-review classification.`}
                </p>
              </div>
            </div>
          )}

          <h4>Five-dimension screening breakdown</h4>
          <div className="breakdown-list">
            {breakdown.dimensions.map((dim) => (
              <div className="breakdown-item" key={dim.key}>
                <div className="breakdown-top">
                  <span>{dim.label}</span>
                  <b>
                    {dim.points} / {dim.max} pts
                  </b>
                </div>
                <div className="breakdown-bar">
                  <i
                    className={dim.tone}
                    style={{ width: `${Math.min(100, (dim.points / dim.max) * 100)}%` }}
                  />
                </div>
                <small>{dim.detail}</small>
              </div>
            ))}
          </div>

          <h4>Why this supplier received this score</h4>
          <div className="reason-list">
            {(s.reasons || []).map((r, i) => (
              <div className="reason" key={`${r.severity}-${i}`}>
                <span className={`reason-dot ${r.severity}`} />
                {r.text}
              </div>
            ))}
          </div>
          <div className="recommendation">
            <div>
              <Activity size={17} />
              <b>Recommended next step</b>
            </div>
            <p>{s.recommendation}</p>
          </div>
          <p className="demo-rules-note">
            Configured demo rules: Weights and thresholds are deterministic screening rules for this
            demonstration, not an external credit bureau or regulatory certification.
          </p>
        </section>

        <div className="detail-side">
          <section className="panel">
            <div className="eyebrow">RISK EVIDENCE FLAGS</div>
            <h3>Recorded risk flags</h3>
            <p className="evidence-note">
              Deterministic risk scoring uses these recorded flags. Uploading or verifying files
              below does not automatically alter the risk score.
            </p>
            <DocRow
              label="GST registration"
              ok={s.gstSubmitted}
              canEdit={canReview}
              busy={flagBusyKey === "gstSubmitted"}
              onToggle={() => handleToggleFlag("gstSubmitted", !s.gstSubmitted)}
            />
            <DocRow
              label="Business licence"
              ok={s.licenceSubmitted}
              canEdit={canReview}
              busy={flagBusyKey === "licenceSubmitted"}
              onToggle={() => handleToggleFlag("licenceSubmitted", !s.licenceSubmitted)}
            />
            <DocRow
              label="Required certifications"
              ok={s.certificationsSubmitted}
              canEdit={canReview}
              busy={flagBusyKey === "certificationsSubmitted"}
              onToggle={() =>
                handleToggleFlag("certificationsSubmitted", !s.certificationsSubmitted)
              }
            />
            {flagError && (
              <div className="inline-banner error flag-error" role="alert">
                <AlertCircle size={15} />
                <span>{flagError}</span>
              </div>
            )}
          </section>

          <section className="panel">
            <div className="eyebrow">PERFORMANCE SNAPSHOT</div>
            <h3>Supplier health</h3>
            <DataRow label="Delivery performance" value={`${s.deliveryScore}%`} />
            <DataRow label="Quality complaints" value={s.qualityComplaints} />
            <DataRow label="Financial stability" value={s.financialStability} />
            <DataRow label="Compliance" value={s.complianceStatus} />
          </section>

          <section className="panel">
            <div className="eyebrow">CONTACT DETAILS</div>
            <h3>Supplier contact</h3>
            <DataRow label="Contact person" value={s.contactName || "—"} />
            <DataRow label="Email" value={s.email || "—"} />
            <DataRow label="Phone" value={s.phone || "—"} />
          </section>
        </div>
      </div>

      <AiExplanationPanel supplier={s} api={api} aiCache={aiCache} />

      <section className="panel documents-section" aria-label="Uploaded compliance files">
        <div className="documents-section-head">
          <div>
            <div className="eyebrow">UPLOADED COMPLIANCE FILES</div>
            <h3>Compliance document storage &amp; verification</h3>
            <p className="muted">
              Uploaded files enter as <b>Uploaded</b> (pending review) and remain separate from
              the risk evidence flags above.
            </p>
          </div>
        </div>

        <DocumentUpload
          supplierId={String(s.id)}
          supplierName={s.name || ""}
          apiBaseUrl="/api"
          authToken={authToken}
          refreshTrigger={docRefreshTrigger}
          onUploadSuccess={handleUploadSuccess}
          onDocumentsLoaded={handleDocumentsLoaded}
          onError={handleDocumentError}
        />

        <div className="doc-review-box">
          <div className="doc-review-head">
            <div>
              <b>Reviewer actions &amp; authenticated downloads</b>
              <p className="muted">
                Download stored files securely or update status between Uploaded and Verified.
              </p>
            </div>
          </div>

          {docActionError && (
            <div className="inline-banner error doc-action-error" role="alert">
              <AlertCircle size={16} />
              <span>{docActionError}</span>
              <button
                type="button"
                className="banner-dismiss"
                onClick={() => setDocActionError("")}
                aria-label="Dismiss document action error"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {docRecords.length === 0 ? (
            docLoadState === "error" ? (
              <div className="doc-load-failed" role="status">
                <span>Unable to load compliance document status.</span>
                <button
                  type="button"
                  className="secondary-btn compact-btn"
                  onClick={retryLoadDocuments}
                >
                  <RotateCcw size={13} /> Retry
                </button>
              </div>
            ) : (
              <div className="empty-state compact-empty">Loading document status...</div>
            )
          ) : (
            <div className="doc-review-list">
              {docRecords.map((doc) => {
                const hasFile = Boolean(doc.id && doc.status !== "Missing");
                const isDownloading = Boolean(doc.id && downloadingIds[doc.id]);
                const isVerifying = Boolean(doc.id && verifyingIds[doc.id]);
                const docStatusCls =
                  doc.status === "Verified"
                    ? "approved"
                    : doc.status === "Uploaded"
                    ? "uploaded"
                    : "pending";

                return (
                  <div className="doc-review-row" key={doc.docType}>
                    <div className="doc-review-meta">
                      <div className="doc-review-title">
                        <b>{doc.docLabel}</b>
                        <span className={`status-badge ${docStatusCls}`}>{doc.status}</span>
                      </div>
                      <small>
                        {hasFile
                          ? `${doc.originalName || "Uploaded file"}${
                              doc.uploadedBy ? ` · Uploaded by ${doc.uploadedBy}` : ""
                            }`
                          : "No file uploaded for this slot yet."}
                      </small>
                    </div>

                    <div className="doc-review-actions">
                      {hasFile && (
                        <button
                          type="button"
                          className="secondary-btn compact-btn"
                          disabled={isDownloading}
                          onClick={() => handleDownloadDocument(doc)}
                        >
                          <Download size={14} />{" "}
                          {isDownloading ? "Downloading..." : "Download"}
                        </button>
                      )}
                      {hasFile && canReview && doc.status === "Uploaded" && (
                        <button
                          type="button"
                          className="primary-btn compact-btn"
                          disabled={isVerifying}
                          onClick={() => handleSetDocumentStatus(doc, "Verified")}
                        >
                          <CheckCircle2 size={14} />{" "}
                          {isVerifying ? "Updating..." : "Mark Verified"}
                        </button>
                      )}
                      {hasFile && canReview && doc.status === "Verified" && (
                        <button
                          type="button"
                          className="secondary-btn compact-btn"
                          disabled={isVerifying}
                          onClick={() => handleSetDocumentStatus(doc, "Uploaded")}
                        >
                          <RotateCcw size={14} />{" "}
                          {isVerifying ? "Updating..." : "Revert to Uploaded"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="panel decision-panel">
        <div className="decision-header">
          <div>
            <div className="eyebrow">PROCUREMENT DECISION</div>
            <h3>Review and take action</h3>
            <p className="muted">
              Record an approval, rejection, or document request with an optional audit note.
            </p>
          </div>
          <div className="decision-buttons">
            <button
              type="button"
              className="secondary-btn"
              disabled={!canReview || decisionBusy}
              onClick={() => submitDecision("Documents requested")}
            >
              <FileCheck2 size={16} />{" "}
              {decisionBusy ? "Submitting..." : "Request documents"}
            </button>
            <button
              type="button"
              className="danger-btn"
              disabled={!canReview || decisionBusy}
              onClick={() => setConfirmReject(true)}
            >
              Reject supplier
            </button>
            <button
              type="button"
              className="primary-btn"
              disabled={!canReview || decisionBusy || s.risk === "High"}
              title={s.risk === "High" ? "Resolve high-risk flags before approval" : ""}
              onClick={() => submitDecision("Approved")}
            >
              <CheckCircle2 size={16} />{" "}
              {decisionBusy ? "Submitting..." : "Approve supplier"}
            </button>
          </div>
        </div>

        <div className="decision-note-wrap">
          <label htmlFor="decision-note">Decision note (optional)</label>
          <textarea
            id="decision-note"
            rows={2}
            value={decisionNote}
            disabled={!canReview || decisionBusy}
            onChange={(e) => setDecisionNote(e.target.value)}
            placeholder="Add context for the audit log (e.g., missing GST evidence, conditional approval rationale, or rejection reason)..."
          />
        </div>

        {s.risk === "High" && (
          <div className="decision-hint warning" role="note">
            <AlertTriangle size={15} />
            <span>
              Approval is disabled while this supplier is classified as High risk. Resolve the
              flagged risks or missing mandatory documents before approving.
            </span>
          </div>
        )}

        {!canReview && (
          <div className="decision-hint" role="note">
            <AlertCircle size={15} />
            <span>Your current role does not have permission to submit procurement decisions.</span>
          </div>
        )}

        {confirmReject && (
          <div className="reject-confirm" role="alertdialog" aria-label="Confirm supplier rejection">
            <div>
              <b>Confirm rejecting {s.name}?</b>
              <p className="muted">
                This will mark the supplier as Rejected and log the decision in the audit trail.
              </p>
            </div>
            <div className="reject-confirm-actions">
              <button
                type="button"
                className="secondary-btn compact-btn"
                disabled={decisionBusy}
                onClick={() => setConfirmReject(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="danger-btn compact-btn"
                disabled={decisionBusy}
                onClick={() => submitDecision("Rejected")}
              >
                {decisionBusy ? "Rejecting..." : "Confirm rejection"}
              </button>
            </div>
          </div>
        )}

        {decisionError && (
          <div className="inline-banner error decision-error" role="alert">
            <AlertCircle size={16} />
            <span>{decisionError}</span>
          </div>
        )}
      </section>

      <section className="panel history-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">AUDIT TRAIL</div>
            <h3>Decision history</h3>
          </div>
          {!historyLoading && (
            <button
              type="button"
              className="secondary-btn compact-btn"
              onClick={loadHistory}
            >
              <RotateCcw size={13} /> Refresh
            </button>
          )}
        </div>

        {historyLoading ? (
          <div className="empty-state">Loading decision history...</div>
        ) : historyError ? (
          <div className="inline-banner error history-error" role="alert">
            <AlertCircle size={16} />
            <span>{historyError}</span>
            <button type="button" className="secondary-btn compact-btn" onClick={loadHistory}>
              <RotateCcw size={13} /> Retry
            </button>
          </div>
        ) : history.length === 0 ? (
          <div className="empty-state">No decisions recorded yet for this supplier.</div>
        ) : (
          <div className="history-list">
            {history.map((h) => {
              const ts = formatAuditTimestamp(h.createdAt);
              return (
                <div className="history-row" key={h.id}>
                  <div className="history-main">
                    <div className="history-top">
                      <b>{h.action}</b>
                      {h.actor && <span className="history-actor">by {h.actor}</span>}
                    </div>
                    {h.note && h.note.trim() && <p className="history-note">{h.note}</p>}
                  </div>
                  <small title={ts.iso || undefined}>{ts.label}</small>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

function AiExplanationPanel({ supplier: s, api, aiCache }) {
  const riskKey = JSON.stringify([
    s.id,
    s.score,
    s.risk,
    Boolean(s.gstSubmitted),
    Boolean(s.licenceSubmitted),
    Boolean(s.certificationsSubmitted),
    s.deliveryScore,
    s.qualityComplaints,
    s.financialStability,
    s.complianceStatus,
  ]);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fallbackCacheRef = useRef(new Map());
  const cache = aiCache || fallbackCacheRef.current;
  const abortRef = useRef(null);
  const activeKeyRef = useRef(riskKey);
  activeKeyRef.current = riskKey;

  const loadExplanation = useCallback(
    async ({ force = false } = {}) => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }

      if (!force && cache.has(riskKey)) {
        setResult(cache.get(riskKey));
        setError("");
        setLoading(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      const requestKey = riskKey;
      const supplierId = s.id;

      setLoading(true);
      setError("");

      try {
        const raw = await api(`/suppliers/${encodeURIComponent(supplierId)}/ai-explanation`, {
          method: "POST",
          signal: controller.signal,
        });
        if (controller.signal.aborted || activeKeyRef.current !== requestKey) return;

        const normalized = normalizeAiResponse(raw, s.recommendation);
        cache.set(requestKey, normalized);
        setResult(normalized);
      } catch (err) {
        if (err.name === "AbortError" || err.isAuthError) return;
        if (activeKeyRef.current !== requestKey) return;
        setError(err.message || "Unable to load AI risk explanation.");
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
        }
      }
    },
    [api, cache, riskKey, s.id, s.recommendation]
  );

  useEffect(() => {
    loadExplanation({ force: false });
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [loadExplanation]);

  return (
    <section className="panel ai-panel" aria-label="AI Risk Explanation">
      <div className="panel-heading ai-head">
        <div>
          <div className="eyebrow">ADVISORY AI SUMMARY</div>
          <h3>
            <Sparkles size={16} className="ai-title-icon" /> AI risk explanation
          </h3>
        </div>
        <div className="ai-head-actions">
          {result && (
            <span
              className={`ai-source-badge ${
                result.source === "gemini" ? "gemini" : "fallback"
              }`}
            >
              {result.source === "gemini" ? "Gemini AI" : "Rules fallback"}
              {result.model ? ` · ${result.model}` : ""}
            </span>
          )}
          <button
            type="button"
            className="secondary-btn compact-btn"
            disabled={loading}
            onClick={() => loadExplanation({ force: true })}
          >
            <RotateCcw size={13} /> {loading ? "Analyzing..." : "Regenerate"}
          </button>
        </div>
      </div>

      {loading && (
        <div className="ai-loading" role="status" aria-live="polite">
          Generating risk explanation from deterministic assessment facts...
        </div>
      )}

      {!loading && error && (
        <div className="inline-banner error ai-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button
            type="button"
            className="secondary-btn compact-btn"
            onClick={() => loadExplanation({ force: true })}
          >
            <RotateCcw size={13} /> Retry
          </button>
        </div>
      )}

      {!loading && !error && result && (
        <div className="ai-body">
          {result.source === "rules-fallback" && (
            <div className="ai-fallback-note" role="status">
              <AlertCircle size={15} />
              <span>
                Gemini API is currently unavailable or unconfigured; showing the grounded
                deterministic rules-fallback explanation.
              </span>
            </div>
          )}

          <p className="ai-explanation-text">{result.explanation}</p>

          <div className="ai-columns">
            <div className="ai-subcard">
              <h4>Key factors</h4>
              {result.keyFactors.length > 0 ? (
                <ul className="ai-factor-list">
                  {result.keyFactors.map((factor, index) => (
                    <li key={`${index}-${factor.slice(0, 24)}`}>{factor}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No additional key factors returned.</p>
              )}
            </div>

            <div className="ai-subcard ai-action-card">
              <h4>Recommended action</h4>
              <p>{result.recommendedAction}</p>
            </div>
          </div>
        </div>
      )}

      <p className="ai-authority-note">
        Advisory only: The deterministic risk engine is authoritative for the risk score,
        classification, and approval restrictions. AI provides supporting explanations only and never
        overrides scores, recommendations, or approval decisions.
      </p>
    </section>
  );
}

function DocRow({ label, ok, canEdit, busy, onToggle }) {
  return (
    <div className="doc-row">
      <div className={`doc-icon ${ok ? "ok" : "missing"}`}>
        {ok ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
      </div>
      <span>{label}</span>
      <div className="doc-row-end">
        <b className={ok ? "text-green" : "text-red"}>{ok ? "Submitted" : "Missing"}</b>
        {canEdit && (
          <button
            type="button"
            className="flag-toggle-btn"
            disabled={busy}
            onClick={onToggle}
          >
            {busy ? "Saving..." : ok ? "Mark missing" : "Mark submitted"}
          </button>
        )}
      </div>
    </div>
  );
}

function DataRow({ label, value }) {
  return (
    <div className="data-row">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function SupplierModal({
  isEditing,
  form,
  setForm,
  formError,
  fieldErrors,
  setFieldErrors,
  onClose,
  onSubmit,
  busy,
}) {
  const nameInputRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    nameInputRef.current?.focus();
    return () => {
      const prev = previousFocusRef.current;
      if (prev && document.body.contains(prev)) {
        prev.focus();
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="supplier-modal-title"
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">
              {isEditing ? "UPDATE ASSESSMENT" : "SUPPLIER ONBOARDING"}
            </div>
            <h2 id="supplier-modal-title">
              {isEditing ? "Edit supplier & assessment" : "Register a supplier"}
            </h2>
            <p className="muted">
              {isEditing
                ? "Update supplier profile and recalculate due diligence risk."
                : "Add supplier details and due diligence evidence."}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close modal"
            disabled={busy}
          >
            <X />
          </button>
        </div>

        {formError && (
          <div className="modal-alert" role="alert">
            <AlertCircle size={16} />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={onSubmit} noValidate>
          <div className="form-grid">
            <Field label="Supplier name" htmlFor="modal-name" required error={fieldErrors.name}>
              <input
                ref={nameInputRef}
                id="modal-name"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                className={fieldErrors.name ? "invalid" : ""}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "modal-name-error" : undefined}
                required
                placeholder="e.g. Apex Auto Components"
              />
            </Field>
            <Field
              label="Registration number"
              htmlFor="modal-registration"
              required
              error={fieldErrors.registrationNumber}
            >
              <input
                id="modal-registration"
                value={form.registrationNumber}
                onChange={(e) => set("registrationNumber", e.target.value)}
                className={fieldErrors.registrationNumber ? "invalid" : ""}
                aria-invalid={Boolean(fieldErrors.registrationNumber)}
                aria-describedby={
                  fieldErrors.registrationNumber ? "modal-registration-error" : undefined
                }
                required
                placeholder="GST / business registration ID"
              />
            </Field>
            <Field
              label="Business category"
              htmlFor="modal-category"
              required
              error={fieldErrors.category}
            >
              <select
                id="modal-category"
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
                className={fieldErrors.category ? "invalid" : ""}
                aria-invalid={Boolean(fieldErrors.category)}
                aria-describedby={fieldErrors.category ? "modal-category-error" : undefined}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Location" htmlFor="modal-location">
              <input
                id="modal-location"
                value={form.location}
                onChange={(e) => set("location", e.target.value)}
                placeholder="City, State"
              />
            </Field>
            <Field label="Contact person" htmlFor="modal-contact">
              <input
                id="modal-contact"
                value={form.contactName}
                onChange={(e) => set("contactName", e.target.value)}
              />
            </Field>
            <Field label="Email" htmlFor="modal-email" error={fieldErrors.email}>
              <input
                id="modal-email"
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                className={fieldErrors.email ? "invalid" : ""}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "modal-email-error" : undefined}
              />
            </Field>
            <Field label="Phone" htmlFor="modal-phone">
              <input
                id="modal-phone"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </Field>
            <Field
              label="Delivery performance (%)"
              htmlFor="modal-delivery"
              error={fieldErrors.deliveryScore}
            >
              <input
                id="modal-delivery"
                type="number"
                min="0"
                max="100"
                step="any"
                value={form.deliveryScore}
                onChange={(e) => set("deliveryScore", e.target.value)}
                className={fieldErrors.deliveryScore ? "invalid" : ""}
                aria-invalid={Boolean(fieldErrors.deliveryScore)}
                aria-describedby={fieldErrors.deliveryScore ? "modal-delivery-error" : undefined}
              />
            </Field>
            <Field
              label="Quality complaints"
              htmlFor="modal-complaints"
              error={fieldErrors.qualityComplaints}
            >
              <input
                id="modal-complaints"
                type="number"
                min="0"
                step="1"
                value={form.qualityComplaints}
                onChange={(e) => set("qualityComplaints", e.target.value)}
                className={fieldErrors.qualityComplaints ? "invalid" : ""}
                aria-invalid={Boolean(fieldErrors.qualityComplaints)}
                aria-describedby={
                  fieldErrors.qualityComplaints ? "modal-complaints-error" : undefined
                }
              />
            </Field>
            <Field label="Financial stability" htmlFor="modal-financial">
              <select
                id="modal-financial"
                value={form.financialStability}
                onChange={(e) => set("financialStability", e.target.value)}
              >
                <option value="Good">Good</option>
                <option value="Moderate">Moderate</option>
                <option value="Poor">Poor</option>
              </select>
            </Field>
            <Field label="Compliance status" htmlFor="modal-compliance">
              <select
                id="modal-compliance"
                value={form.complianceStatus}
                onChange={(e) => set("complianceStatus", e.target.value)}
              >
                <option value="Compliant">Compliant</option>
                <option value="Under review">Under review</option>
                <option value="Non-compliant">Non-compliant</option>
              </select>
            </Field>
          </div>

          <div className="form-section-label">DOCUMENT VERIFICATION</div>
          <div className="checkbox-grid">
            {[
              ["gstSubmitted", "GST registration"],
              ["licenceSubmitted", "Business licence"],
              ["certificationsSubmitted", "Required certifications"],
            ].map(([key, label]) => (
              <label key={key} className="check-label">
                <input
                  type="checkbox"
                  checked={Boolean(form[key])}
                  onChange={(e) => set(key, e.target.checked)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="modal-footer">
            <button type="button" className="secondary-btn" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" disabled={busy}>
              {busy
                ? isEditing
                  ? "Updating..."
                  : "Saving..."
                : isEditing
                ? "Save & re-assess supplier"
                : "Save & assess supplier"}{" "}
              <ChevronRight size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, required, error, children }) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>
        {label}
        {required && " *"}
      </label>
      {children}
      {error && (
        <small id={htmlFor ? `${htmlFor}-error` : undefined} className="field-error">
          {error}
        </small>
      )}
    </div>
  );
}

function AppRoot() {
  return <App />;
}

createRoot(document.getElementById("root")).render(<AppRoot />);
