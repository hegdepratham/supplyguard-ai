import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  CheckCircle2,
  Clock3,
  X,
  FileCheck2,
  Activity,
  ArrowUpRight,
  Cpu,
  Sparkles,
  RefreshCw,
  XCircle,
  ShieldAlert,
  FileText,
  History,
  Lock,
  Gauge,
  Settings,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  Download,
  ArrowLeftRight,
  Scale,
  Menu,
  MapPin,
  Phone,
  Mail,
} from "lucide-react";
import DocumentUpload from "./components/DocumentUpload.jsx";
import DecisionCenter, {
  CategoryScoreBars,
  EVALUATION_STAGES,
  LiveEvaluationStepper,
  decisionTone,
} from "./components/DecisionCenter.jsx";
import "./style.css";

const api = async (path, options = {}) => {
  const token = localStorage.getItem("sg_token");
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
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
  mandatoryDocsVerified: false,
  deliveryScore: 80,
  qualityComplaints: 0,
  financialStability: "Moderate",
  complianceStatus: "Under review",
  annualRevenue: "Stable",
  debtLevel: "Moderate",
  creditRating: "BBB",
  bankruptcyIndicator: false,
  legalDisputes: 0,
  sanctionsMatch: false,
  sanctionsVerified: false,
  verifiedComplianceViolation: false,
  unverifiedAllegations: "",
  productionCapacity: "Adequate",
  manufacturingCapability: "Standard",
  infrastructureRating: "Standard",
  workforceAvailability: "Adequate",
  defectRate: 1.0,
  qualityCertifications: "",
  qmsVerified: false,
  dataProtectionPractices: "Standard",
  securityCertifications: "None",
  previousDataBreaches: 0,
  cyberRiskIndicator: "Low",
  environmentalCompliance: "Compliant",
  sustainabilityCertifications: "",
  ethicalLaborPractices: "Self-reported",
  esgScore: 72,
  yearsInOperation: 6,
  verifiedCustomerReviews: 4.1,
  contractPerformance: "Meets",
  certExpiryDate: "",
  licenceExpiryDate: "",
  conflictingInfoNotes: "",
};

function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("sg_user") || "null"));
  const [page, setPage] = useState(() => { try { const p = JSON.parse(localStorage.getItem("sg_prefs") || "{}"); return ["dashboard", "suppliers", "risk", "documents", "insights", "settings", "decisions"].includes(p.landing) ? p.landing : "dashboard"; } catch { return "dashboard"; } });
  const [suppliers, setSuppliers] = useState([]);
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [decisionsList, setDecisionsList] = useState([]);
  const [notifications, setNotifications] = useState({ items: [], unreadCount: 0 });
  const [notifOpen, setNotifOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("All risks");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyDemo, setBusyDemo] = useState(false);
  const [detailRefreshTick, setDetailRefreshTick] = useState(0);
  const [liveEvalState, setLiveEvalState] = useState({
    running: false,
    stageIndex: 0,
    supplierName: "",
    lastResult: null,
  });
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [docSupplierId, setDocSupplierId] = useState(null);
  const [insightSupplierId, setInsightSupplierId] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const toggleCompare = (id) => setCompareIds((ids) => ids.includes(id) ? ids.filter((x) => x !== id) : (ids.length >= 3 ? (notify("Compare up to 3 suppliers at a time."), ids) : [...ids, id]));

  const notify = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [s, d, a, dl, notif] = await Promise.all([
        api("/suppliers"),
        api("/dashboard"),
        api("/analytics/supplier-decisions"),
        api("/suppliers/decisions"),
        api("/notifications"),
      ]);
      setSuppliers(s);
      setStats(d);
      setAnalytics(a);
      setDecisionsList(dl);
      setNotifications(notif);
      setSelected((prev) => (prev ? s.find((x) => x.id === prev.id) || null : null));
    } catch (e) {
      notify(e.message);
    }
  }, [notify]);

  useEffect(() => {
    if (user) refresh();
  }, [user, refresh]);

  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => loadFiltered(), 180);
    return () => clearTimeout(t);
  }, [query, riskFilter, statusFilter, user]);

  async function loadFiltered() {
    try {
      setSuppliers(
        await api(
          `/suppliers?q=${encodeURIComponent(query)}&risk=${encodeURIComponent(riskFilter)}&status=${encodeURIComponent(statusFilter)}`
        )
      );
    } catch {
      // Ignore transient filter errors.
    }
  }

  async function login(email, password) {
    setBusy(true);
    try {
      const d = await api("/login", { method: "POST", body: JSON.stringify({ email, password }) });
      localStorage.setItem("sg_token", d.token);
      localStorage.setItem("sg_user", JSON.stringify(d.user));
      setUser(d.user);
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem("sg_token");
    localStorage.removeItem("sg_user");
    setUser(null);
    setSelected(null);
    setNotifOpen(false);
  }

  async function saveSupplier(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const isEdit = Boolean(editingId);
      const saved = await api(isEdit ? `/suppliers/${editingId}` : "/suppliers", {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify(form),
      });
      setModal(false);
      setEditingId(null);
      setForm(initialForm);
      await refresh();
      setSelected(saved);
      setDetailRefreshTick((t) => t + 1);
      notify(isEdit ? "Supplier updated and automatically re-evaluated." : "Supplier registered and initially evaluated.");
    } catch (e2) {
      notify(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function runAnimatedEvaluation(supplierObj, { triggerType = "manual_evaluation", force = true } = {}) {
    setLiveEvalState({
      running: true,
      stageIndex: 0,
      supplierId: supplierObj.id,
      supplierName: supplierObj.name,
      lastResult: null,
    });

    const stagePromise = (async () => {
      for (let i = 0; i < EVALUATION_STAGES.length; i++) {
        setLiveEvalState((prev) => ({ ...prev, stageIndex: i }));
        await new Promise((r) => setTimeout(r, 170));
      }
    })();

    try {
      const endpoint =
        triggerType === "manual_evaluation"
          ? "/suppliers/evaluate"
          : `/suppliers/${supplierObj.id}/re-evaluate`;
      const payload =
        triggerType === "manual_evaluation"
          ? { supplierId: supplierObj.id, triggerType, force }
          : { triggerType };

      const [res] = await Promise.all([
        api(endpoint, { method: "POST", body: JSON.stringify(payload) }),
        stagePromise,
      ]);

      setLiveEvalState({
        running: false,
        stageIndex: EVALUATION_STAGES.length - 1,
        supplierId: supplierObj.id,
        supplierName: supplierObj.name,
        lastResult: res,
      });
      await refresh();
      setDetailRefreshTick((t) => t + 1);
      notify(`Evaluation complete: ${res.evaluation.final_decision} (${res.evaluation.overall_score}/100).`);
      return res;
    } catch (e) {
      setLiveEvalState({ running: false, stageIndex: 0, supplierId: null, supplierName: "", lastResult: null });
      notify(e.message);
      return null;
    }
  }

  async function handleRunDemoScenarios() {
    setBusyDemo(true);
    try {
      const res = await api("/demo/decision-scenarios", { method: "POST" });
      await refresh();
      if (res?.results?.[0]) {
        setLiveEvalState({
          running: false,
          stageIndex: EVALUATION_STAGES.length - 1,
          supplierName: "3 Simulated Demo Suppliers",
          lastResult: res.results[0],
        });
      }
      notify(`Simulated demo scenarios evaluated (${res.count} outcomes: APPROVED, REJECTED, NEEDS MANUAL REVIEW).`);
    } catch (e) {
      notify(e.message);
    } finally {
      setBusyDemo(false);
    }
  }

  async function markNotifRead(n) {
    try {
      const updated = await api(`/notifications/${n.id}/read`, { method: "PATCH" });
      setNotifications(updated);
      if (n.supplierId) {
        const target = suppliers.find((x) => x.id === n.supplierId);
        if (target) {
          setSelected(target);
          setNotifOpen(false);
        }
      }
    } catch (e) {
      notify(e.message);
    }
  }

  async function markAllRead() {
    try {
      setNotifications(await api("/notifications/read-all", { method: "POST" }));
    } catch (e) {
      notify(e.message);
    }
  }

  if (!user) return <Login onLogin={login} busy={busy} toast={toast} />;

  return (
    <div className={`app-shell ${navOpen ? "nav-open" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><ShieldCheck size={22} /></div>
          <div><b>SupplyGuard</b><small>PROCUREMENT INTELLIGENCE</small></div>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <button
          className={`nav-item ${page === "dashboard" && !selected ? "active" : ""}`}
          onClick={() => { setPage("dashboard"); setSelected(null); }}
        >
          <LayoutDashboard size={18} /> Overview
        </button>
        <button
          className={`nav-item ${page === "decisions" && !selected ? "active" : ""}`}
          onClick={() => { setPage("decisions"); setSelected(null); }}
        >
          <Cpu size={18} /> Decision Center
          <span className="nav-count">{analytics?.manualReviewCount ?? 0}</span>
        </button>
        <button
          className={`nav-item ${page === "suppliers" && !selected ? "active" : ""}`}
          onClick={() => { setPage("suppliers"); setSelected(null); }}
        >
          <Building2 size={18} /> Suppliers <span className="nav-count">{stats?.total || 0}</span>
        </button>
        <button
          className={`nav-item ${page === "risk" && !selected ? "active" : ""}`}
          onClick={() => { setPage("risk"); setSelected(null); setNavOpen(false); }}
        >
          <Gauge size={18} /> Risk Assessment
        </button>
        <button
          className={`nav-item ${page === "documents" && !selected ? "active" : ""}`}
          onClick={() => { setPage("documents"); setSelected(null); setNavOpen(false); }}
        >
          <FileCheck2 size={18} /> Documents
        </button>
        <button
          className={`nav-item ${page === "insights" && !selected ? "active" : ""}`}
          onClick={() => { setPage("insights"); setSelected(null); setNavOpen(false); }}
        >
          <Sparkles size={18} /> AI Insights
        </button>
        <button
          className={`nav-item ${page === "settings" && !selected ? "active" : ""}`}
          onClick={() => { setPage("settings"); setSelected(null); setNavOpen(false); }}
        >
          <Settings size={18} /> Settings
        </button>
        <button className="nav-item" onClick={logout}>
          <LogOut size={18} /> Logout
        </button>

        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">{user.name.split(" ").map((x) => x[0]).join("").slice(0, 2)}</div>
            <div className="user-meta">
              <b>{user.name}</b>
              <small>{user.role === "admin" ? "Administrator" : "Procurement manager"}</small>
            </div>
            <button className="icon-button" title="Sign out" onClick={logout}><LogOut size={17} /></button>
          </div>
          <div className="sidebar-foot">SUPPLYGUARD • SIMULATED DEMO</div>
        </div>
      </aside>
      {navOpen && <div className="nav-scrim" onClick={() => setNavOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button hamburger" onClick={() => setNavOpen((v) => !v)} aria-label="Toggle navigation"><Menu size={20} /></button>
          <div className="topbar-title">
            <div className="eyebrow">PROCUREMENT / {selected ? "SUPPLIER EVALUATION" : page.toUpperCase()}</div>
            <h1>
              {selected
                ? "Supplier Evaluation & Decision Profile"
                : page === "dashboard"
                  ? "Overview"
                  : page === "decisions"
                    ? "Automated Decision Center"
                    : page === "risk"
                      ? "Risk Assessment"
                      : page === "documents"
                        ? "Documents"
                        : page === "insights"
                          ? "AI Insights"
                          : page === "settings"
                            ? "Settings"
                            : "Supplier directory"}
            </h1>
          </div>

          <div className="top-actions">
            <div className="global-search"><Search size={16} /><input placeholder="Search suppliers…" value={query} onChange={(e) => { setQuery(e.target.value); setSelected(null); setPage("suppliers"); }} aria-label="Global supplier search" /></div>
            <span className="live-pill"><i /> AI DECISION ENGINE READY</span>
            <div className="notif-wrap">
              <button
                className="icon-button notification"
                title="Notifications"
                onClick={() => setNotifOpen((v) => !v)}
              >
                <Bell size={18} />
                {notifications.unreadCount > 0 && <span className="notif-badge">{notifications.unreadCount}</span>}
              </button>
              {notifOpen && (
                <div className="notif-popover">
                  <div className="notif-head">
                    <b>Procurement Alerts ({notifications.unreadCount} unread)</b>
                    <button className="text-btn" onClick={markAllRead}>Mark all read</button>
                  </div>
                  <div className="notif-list">
                    {notifications.items.length === 0 ? (
                      <div className="empty-state">No alerts yet. Evaluate a supplier to generate alerts.</div>
                    ) : (
                      notifications.items.map((n) => (
                        <button
                          key={n.id}
                          className={`notif-item ${n.isRead ? "read" : "unread"} sev-${n.severity}`}
                          onClick={() => markNotifRead(n)}
                        >
                          <div className="notif-item-top">
                            <b>{n.title}</b>
                            <small>{new Date(n.createdAt).toLocaleTimeString()}</small>
                          </div>
                          <p>{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="top-avatar">{user.name[0]}</div>
          </div>
        </header>

        <div className="content">
          {selected ? (
            <SupplierDetail
              supplier={selected}
              user={user}
              refreshTick={detailRefreshTick}
              liveEvalState={liveEvalState}
              onBack={() => setSelected(null)}
              onEdit={() => {
                setEditingId(selected.id);
                const sanitized = Object.fromEntries(
                  Object.entries(selected).map(([k, v]) => [k, v === null || v === undefined ? initialForm[k] ?? "" : v])
                );
                setForm({ ...initialForm, ...sanitized });
                setModal(true);
              }}
              onRunEval={(opts) => runAnimatedEvaluation(selected, opts)}
              onAfterMutation={async () => {
                await refresh();
                setDetailRefreshTick((t) => t + 1);
              }}
              notify={notify}
            />
          ) : page === "decisions" ? (
            <DecisionCenter
              analytics={analytics}
              decisionsList={decisionsList}
              onOpenSupplier={(s) => setSelected(s)}
              onEvaluateSupplier={(s) => runAnimatedEvaluation(s, { triggerType: "manual_evaluation", force: true })}
              onRunDemoScenarios={handleRunDemoScenarios}
              liveEvalState={liveEvalState}
              busyDemo={busyDemo}
            />
          ) : page === "dashboard" ? (
            <Dashboard
              stats={stats}
              analytics={analytics}
              suppliers={suppliers}
              onOpen={(s) => setSelected(s)}
              onAll={() => setPage("suppliers")}
              onDecisionCenter={() => setPage("decisions")}
            />
          ) : page === "risk" ? (
            <RiskAssessmentPage suppliers={suppliers} onOpenSupplier={(s) => setSelected(s)} />
          ) : page === "documents" ? (
            <DocumentsPageM2 suppliers={suppliers} initialId={docSupplierId} notify={notify} onAfterChange={refresh} />
          ) : page === "insights" ? (
            <AiInsightsPage suppliers={suppliers} initialId={insightSupplierId} onOpenSupplier={(s) => setSelected(s)} />
          ) : page === "settings" ? (
            <SettingsPageM2 user={user} onLogout={logout} onGoPage={(p) => { setPage(p); setSelected(null); }} />
          ) : (
            <SupplierList
              suppliers={suppliers}
              query={query}
              setQuery={setQuery}
              risk={riskFilter}
              setRisk={setRiskFilter}
              status={statusFilter}
              setStatus={setStatusFilter}
              onOpen={setSelected}
              compareIds={compareIds}
              onToggleCompare={toggleCompare}
              onCompare={() => setCompareOpen(true)}
              onAdd={() => {
                setEditingId(null);
                setForm(initialForm);
                setModal(true);
              }}
            />
          )}
        </div>
      </main>

      {compareOpen && suppliers.filter((x) => compareIds.includes(x.id)).length > 0 && (
        <CompareModalM2 suppliers={suppliers.filter((x) => compareIds.includes(x.id))} onClose={() => setCompareOpen(false)} onOpen={(s) => { setCompareOpen(false); setSelected(s); }} />
      )}
      {modal && (
        <SupplierModal
          form={form}
          setForm={setForm}
          isEdit={Boolean(editingId)}
          onClose={() => { setModal(false); setEditingId(null); }}
          onSubmit={saveSupplier}
          busy={busy}
        />
      )}
      {toast && <div className="toast"><CheckCircle2 size={17} />{toast}</div>}
    </div>
  );
}

function Login({ onLogin, busy, toast }) {
  const [email, setEmail] = useState("admin@supplyguard.demo");
  const [password, setPassword] = useState("demo1234");
  const [showPw, setShowPw] = useState(false);
  const [fieldErr, setFieldErr] = useState({});
  const submitLogin = (e) => {
    e.preventDefault();
    const errs = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = "Enter a valid work email.";
    if (!password) errs.password = "Enter your password.";
    setFieldErr(errs);
    if (!Object.keys(errs).length) onLogin(email.trim(), password);
  };
  return (
    <div className="login-page">
      <div className="login-art">
        <div className="login-brand"><div className="brand-icon"><ShieldCheck /></div><b>SupplyGuard</b></div>
        <div className="art-copy">
          <div className="eyebrow light">INTELLIGENT PROCUREMENT PLATFORM</div>
          <h1>Make supplier risk<br /><em>visible.</em></h1>
          <p>One workspace for automated 7-domain supplier evaluation, evidence verification, and auditable procurement decisions.</p>
          <div className="art-stat-row">
            <div><b>360°</b><small>SUPPLIER VISIBILITY</small></div>
            <div><b>AI</b><small>EXPLAINABLE DECISIONS</small></div>
            <div><b>07</b><small>RISK DOMAINS</small></div>
          </div>
        </div>
        <div className="art-orb orb-one" /><div className="art-orb orb-two" />
      </div>
      <div className="login-panel">
        <div className="login-form-wrap">
          <div className="eyebrow">WELCOME BACK</div>
          <h2>Sign in to SupplyGuard</h2>
          <p className="muted">Access your procurement intelligence workspace.</p>
          <form onSubmit={submitLogin} noValidate>
            <label className="field-label" htmlFor="login-email">Work email</label>
            <div className="input-with-icon"><Mail size={16} /><input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></div>
            {fieldErr.email && <div className="field-error">{fieldErr.email}</div>}
            <label className="field-label" htmlFor="login-password">Password</label>
            <div className="input-with-icon"><Lock size={16} /><input id="login-password" type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"} style={{ border: 0, background: "transparent", color: "var(--muted)", display: "grid", placeItems: "center", padding: 4 }}>{showPw ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </div>
            {fieldErr.password && <div className="field-error">{fieldErr.password}</div>}
            <button className="primary-btn full" disabled={busy}>
              {busy ? <span className="spinner" /> : null} {busy ? "Signing in..." : "Sign in securely"} <ChevronRight size={17} />
            </button>
          </form>
          <div className="demo-login">
            <b>Demo access</b>
            <span>admin@supplyguard.demo (Administrator — override capable)</span>
            <span>Password: demo1234</span>
            <div className="demo-divider" />
            <span>manager@supplyguard.demo • same password (Manager)</span>
          </div>
          {toast && <div className="error-text">{toast}</div>}
          <div className="login-legal">Simulated demo workspace · Role-based access</div>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ stats, analytics, suppliers, onOpen, onAll, onDecisionCenter }) {
  const risk = stats?.riskCounts || { Low: 0, Medium: 0, High: 0 };
  return (
    <>
      <div className="welcome-row">
        <div>
          <div className="eyebrow">PROCUREMENT INTELLIGENCE</div>
          <h2>Supplier Pulse &amp; Automated Decisions</h2>
          <p className="muted">Live overview of supplier risk exposure, pending manual reviews, and automated policy decisions.</p>
        </div>
        <div className="detail-actions">
          <button className="secondary-btn" onClick={onAll}>Supplier directory <ArrowUpRight size={16} /></button>
          <button className="primary-btn" onClick={onDecisionCenter}><Cpu size={15} /> Open Decision Center</button>
        </div>
      </div>

      <div className="metric-grid">
        <Metric label="Total suppliers" value={stats?.total ?? "—"} icon={<Building2 />} note={`${analytics?.totalEvaluated ?? 0} AI-evaluated`} tone="blue" />
        <Metric label="Approved suppliers" value={stats?.approved ?? "—"} icon={<CheckCircle2 />} note={`${analytics?.approvalRate ?? 0}% approval rate`} tone="green" />
        <Metric label="Pending / Manual Review" value={stats?.pending ?? "—"} icon={<Clock3 />} note={`${analytics?.manualReviewCount ?? 0} in review queue`} tone="amber" />
        <Metric label="High risk suppliers" value={stats?.highRisk ?? "—"} icon={<AlertTriangle />} note={`${analytics?.rejectedCount ?? 0} rejected`} tone="red" />
      </div>

      <div className="dashboard-grid">
        <section className="panel risk-panel">
          <div className="panel-heading">
            <div><div className="eyebrow">RISK DISTRIBUTION</div><h3>Supplier risk landscape</h3></div>
            <span className="subtle-tag">LIVE ASSESSMENT</span>
          </div>
          <div className="risk-visual">
            <div
              className="donut"
              style={{
                "--low": `${(risk.Low / (stats?.total || 1)) * 100}%`,
                "--med": `${(risk.Medium / (stats?.total || 1)) * 100}%`,
              }}
            >
              <div><b>{stats?.total ?? 0}</b><small>SUPPLIERS</small></div>
            </div>
            <div className="risk-legend">
              <RiskLegend color="green" label="Low risk" value={risk.Low} />
              <RiskLegend color="amber" label="Medium risk" value={risk.Medium} />
              <RiskLegend color="red" label="High risk" value={risk.High} />
            </div>
          </div>
          <div className="risk-foot"><ShieldCheck size={16} /> Deterministic rules remain authoritative; AI explains evidence without bypassing compliance.</div>
        </section>

        <section className="panel attention-panel">
          <div className="panel-heading">
            <div><div className="eyebrow">PRIORITY QUEUE</div><h3>Needs your attention</h3></div>
            <span className="count-badge">{suppliers.filter((s) => s.risk === "High").length} FLAGS</span>
          </div>
          <div className="attention-list">
            {suppliers.filter((s) => s.risk === "High").slice(0, 4).map((s) => (
              <button className="attention-item" key={s.id} onClick={() => onOpen(s)}>
                <div className="attention-icon"><AlertTriangle size={17} /></div>
                <div className="attention-meta">
                  <b>{s.name}</b>
                  <small>{s.reasons[0]?.text || "Risk review required"}</small>
                </div>
                <span className="score-mini">{s.score}</span>
                <ChevronRight size={16} />
              </button>
            ))}
            {!suppliers.some((s) => s.risk === "High") && <div className="empty-state">No high-risk suppliers in this view.</div>}
          </div>
        </section>
      </div>

      <section className="panel table-panel">
        <div className="panel-heading">
          <div><div className="eyebrow">LATEST ACTIVITY</div><h3>Recently assessed suppliers</h3></div>
          <button className="text-btn" onClick={onAll}>View all <ChevronRight size={15} /></button>
        </div>
        <SupplierTable suppliers={suppliers.slice(0, 5)} onOpen={onOpen} />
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
  return <div className="legend-row"><i className={color} /><span>{label}</span><b>{value}</b></div>;
}

function SupplierList({ suppliers, query, setQuery, risk, setRisk, status, setStatus, onOpen, onAdd, compareIds, onToggleCompare, onCompare }) {
  const [sort, setSort] = useState("newest");
  const [category, setCategory] = useState("All categories");
  const [docStatus, setDocStatus] = useState("all");
  const visible = useMemo(() => {
    let rows = [...suppliers];
    if (category !== "All categories") rows = rows.filter((s) => s.category === category);
    if (docStatus === "missing") rows = rows.filter((s) => missingDocsM2(s).length > 0);
    if (docStatus === "complete") rows = rows.filter((s) => missingDocsM2(s).length === 0);
    const by = {
      newest: (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
      oldest: (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0),
      scoreDesc: (a, b) => b.score - a.score, scoreAsc: (a, b) => a.score - b.score,
      nameAsc: (a, b) => a.name.localeCompare(b.name), nameDesc: (a, b) => b.name.localeCompare(a.name),
    }[sort];
    return rows.sort(by);
  }, [suppliers, category, docStatus, sort]);
  return (
    <>
      <div className="directory-head">
        <div>
          <div className="eyebrow">SUPPLIER NETWORK</div>
          <h2>All suppliers <span className="total-chip">{visible.length}</span></h2>
          <p className="muted">Search, register, upload documents, and trigger automated 7-domain evaluations.</p>
        </div>
        <div className="head-actions">
          {compareIds?.length > 0 && <button className="secondary-btn" onClick={onCompare}><ArrowLeftRight size={16} /> Compare ({compareIds.length})</button>}
          <button className="primary-btn" onClick={onAdd}><Plus size={17} /> Add supplier</button>
        </div>
      </div>
      <div className="filter-bar">
        <div className="search-box">
          <Search size={17} />
          <input
            placeholder="Search supplier, registration or location..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select value={risk} onChange={(e) => setRisk(e.target.value)}>
          <option>All risks</option><option>Low</option><option>Medium</option><option>High</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option>All statuses</option><option>Approved</option><option>Pending</option><option>Rejected</option><option>Documents requested</option>
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option>All categories</option><option>Precision parts</option><option>Raw materials</option><option>Electronic components</option><option>Polymer components</option><option>Fasteners</option><option>Other</option>
        </select>
        <select value={docStatus} onChange={(e) => setDocStatus(e.target.value)} aria-label="Filter by document status">
          <option value="all">All documents</option><option value="missing">Missing documents</option><option value="complete">Complete</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort suppliers">
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="scoreDesc">Highest risk score</option><option value="scoreAsc">Lowest risk score</option><option value="nameAsc">Name A–Z</option><option value="nameDesc">Name Z–A</option>
        </select>
        <button className="secondary-btn" onClick={() => { setRisk("All risks"); setStatus("All statuses"); setCategory("All categories"); setDocStatus("all"); setQuery(""); }}>Clear</button>
      </div>
      <section className="panel table-panel directory-table">
        <SupplierTable suppliers={visible} onOpen={onOpen} compareIds={compareIds} onToggleCompare={onToggleCompare} />
        {!visible.length && <div className="empty-state">No suppliers match these filters.</div>}
        <div className="table-note">Tick up to 3 suppliers to compare them side by side. Risk is always calculated by the backend rules engine.</div>
      </section>
    </>
  );
}

function SupplierTable({ suppliers, onOpen, compareIds, onToggleCompare }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>{onToggleCompare && <th aria-label="Compare"><span className="sr-only">Compare</span></th>}<th>SUPPLIER</th><th>CATEGORY</th><th>RISK SCORE</th><th>RISK LEVEL</th><th>DOCUMENTS</th><th>STATUS</th><th>LOCATION</th><th /></tr>
        </thead>
        <tbody>
          {suppliers.map((s) => (
            <tr key={s.id} onClick={() => onOpen(s)}>
              {onToggleCompare && <td onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${s.name} to compare`} checked={compareIds?.includes(s.id)} onChange={() => onToggleCompare(s.id)} /></td>}
              <td>
                <div className="supplier-cell">
                  <div className="supplier-logo">{s.name.split(" ").map((x) => x[0]).join("").slice(0, 2)}</div>
                  <div><b>{s.name}</b><small>{s.registrationNumber}</small></div>
                </div>
              </td>
              <td>{s.category}</td>
              <td>
                <div className="score-cell">
                  <b>{s.score}</b>
                  <div className="score-track"><i style={{ width: `${s.score}%` }} className={s.risk.toLowerCase()} /></div>
                </div>
              </td>
              <td><RiskBadge risk={s.risk} /></td>
              <td>{missingDocsM2(s).length ? <span className="doc-missing-count">{missingDocsM2(s).length} missing</span> : <span className="doc-ok-count">Complete</span>}</td>
              <td><StatusBadge status={s.status} /></td>
              <td>{s.location}</td>
              <td><ChevronRight size={16} className="row-arrow" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RiskBadge({ risk }) {
  const norm = String(risk || "medium").toLowerCase();
  return <span className={`risk-badge ${norm}`}><i />{risk} risk</span>;
}

function StatusBadge({ status }) {
  const cls = status === "Approved" ? "approved" : status === "Rejected" ? "rejected" : "pending";
  return <span className={`status-badge ${cls}`}>{status}</span>;
}

function SupplierDetail({
  supplier: s,
  user,
  refreshTick,
  liveEvalState,
  onBack,
  onEdit,
  onRunEval,
  onAfterMutation,
  notify,
}) {
  const [evalDetail, setEvalDetail] = useState(null);
  const [auditHistory, setAuditHistory] = useState(null);
  const [triggerType, setTriggerType] = useState("admin_re_evaluation");
  const [overrideModal, setOverrideModal] = useState(null); // { targetDecision, endpoint }
  const [showDeleteInfo, setShowDeleteInfo] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideComment, setOverrideComment] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);

  const loadDetailData = useCallback(async () => {
    try {
      const [ev, audit] = await Promise.all([
        api(`/suppliers/${s.id}/evaluation`),
        api(`/suppliers/${s.id}/audit-history`),
      ]);
      setEvalDetail(ev);
      setAuditHistory(audit);
    } catch (e) {
      notify(e.message);
    }
  }, [s.id, notify]);

  useEffect(() => {
    loadDetailData();
  }, [loadDetailData, refreshTick]);

  const evaluation = evalDetail?.evaluation;
  const documents = evalDetail?.documents || [];
  const extractions = evalDetail?.extractions || [];
  const currentRecommendation = evaluation?.ai_recommendation || evaluation?.decision;
  const activeDecision = evaluation?.final_decision || evaluation?.decision || "PENDING EVALUATION";

  async function verifyDocument(docId) {
    try {
      await api(`/suppliers/${s.id}/documents/${docId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "Verified" }),
      });
      notify("Document marked Verified; supplier automatically re-evaluated.");
      await onAfterMutation();
    } catch (e) {
      notify(e.message);
    }
  }

  function handleDecisionClick(targetDecision, endpoint) {
    const isOverride = Boolean(currentRecommendation && currentRecommendation !== targetDecision);
    if (isOverride) {
      setOverrideModal({ targetDecision, endpoint });
      setOverrideReason("");
      setOverrideComment("");
      return;
    }
    submitDecision(endpoint, { reason: "Aligned with automated evaluation.", comment: "" });
  }

  async function submitDecision(endpoint, payload) {
    setSubmittingDecision(true);
    try {
      await api(`/suppliers/${s.id}/${endpoint}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setOverrideModal(null);
      notify("Supplier decision recorded in audit trail.");
      await onAfterMutation();
    } catch (e) {
      notify(e.message);
    } finally {
      setSubmittingDecision(false);
    }
  }

  return (
    <>
      <button className="back-link" onClick={onBack}>← Back to suppliers</button>

      <div className="detail-title-row">
        <div className="detail-company">
          <div className="supplier-logo big">{s.name.split(" ").map((x) => x[0]).join("").slice(0, 2)}</div>
          <div>
            <h2>{s.name}</h2>
            <p className="muted">
              {s.category} · {s.location || "Location unspecified"}
              {s.isSimulated ? " · Simulated Profile" : ""}
            </p>
            <span className="registration">{s.registrationNumber}</span>
          </div>
        </div>
        <div className="detail-actions">
          <StatusBadge status={s.status} />
          <span className={`decision-pill ${decisionTone(activeDecision)}`}>{activeDecision}</span>
          <button className="secondary-btn" onClick={onEdit}>Edit profile</button>
          <select
            className="trigger-select"
            value={triggerType}
            onChange={(e) => setTriggerType(e.target.value)}
            aria-label="Re-evaluation trigger"
          >
            <option value="admin_re_evaluation">Admin reassessment</option>
            <option value="compliance_alert">Compliance alert</option>
            <option value="certification_expiry">Certification expiry check</option>
          </select>
          <button
            className="primary-btn"
            disabled={liveEvalState.running}
            onClick={() => onRunEval({ triggerType, force: true })}
          >
            <RefreshCw size={15} /> {liveEvalState.running ? "Evaluating..." : "Re-evaluate AI"}
          </button>
        </div>
      </div>

      {(liveEvalState.supplierId === s.id || liveEvalState.lastResult?.supplier?.id === s.id) && (
        <LiveEvaluationStepper
          activeStageIndex={liveEvalState.stageIndex}
          running={liveEvalState.running && liveEvalState.supplierId === s.id}
          supplierName={liveEvalState.supplierName}
          lastResult={liveEvalState.lastResult?.supplier?.id === s.id ? liveEvalState.lastResult : null}
        />
      )}

      <div className="detail-grid">
        <div style={{ display: "grid", gap: 16 }}>
          <section className="panel assessment-card">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">AUTOMATED 7-DOMAIN DECISION ENGINE</div>
                <h3>AI Evaluation &amp; Deterministic Risk</h3>
              </div>
              <div className="detail-actions">
                <span className="subtle-tag">
                  {evaluation?.source === "gemini" ? `Gemini (${evaluation.model})` : "Deterministic / Rules Fallback"}
                </span>
                <RiskBadge risk={s.risk} />
              </div>
            </div>

            <div className="score-display dual">
              <div className={`score-circle ${decisionTone(activeDecision)}`}>
                <b>{evaluation?.overall_score ?? "—"}</b><small>/ 100</small>
              </div>
              <div>
                <h2>{activeDecision}</h2>
                <p className="muted">
                  Quality/Compliance Score: <b>{evaluation?.overall_score ?? "—"}/100</b> ·
                  Risk Index: <b>{s.score}/100</b> ·
                  Confidence: <b>{evaluation?.confidence ? `${Math.round(evaluation.confidence * 100)}%` : "—"}</b>
                </p>
                <small className="muted">Policy {evaluation?.policy_version || "SG-POLICY-2026.1"}</small>
              </div>
            </div>

            <div className="recommendation">
              <div><Sparkles size={16} /><b>AI Explanation &amp; Decision Rationale</b></div>
              <p>{evaluation?.ai_summary || evaluation?.decision_reason}</p>
            </div>

            <div style={{ marginTop: 18 }}>
              <h4>Category-Wise Risk &amp; Readiness Scores</h4>
              <CategoryScoreBars categoryScores={evaluation?.category_scores} />
            </div>

            <div className="findings-grid">
              <div className="finding-box positive">
                <div className="eyebrow">POSITIVE FINDINGS</div>
                {(evaluation?.positive_findings || []).length ? (
                  <ul>{evaluation.positive_findings.map((f, i) => <li key={i}>{f}</li>)}</ul>
                ) : (
                  <small className="muted">None recorded.</small>
                )}
              </div>
              <div className="finding-box negative">
                <div className="eyebrow">NEGATIVE FINDINGS</div>
                {(evaluation?.negative_findings || []).length ? (
                  <ul>{evaluation.negative_findings.map((f, i) => <li key={i}>{f}</li>)}</ul>
                ) : (
                  <small className="muted">No adverse findings.</small>
                )}
              </div>
            </div>

            {((evaluation?.missing_documents || []).length > 0 ||
              (evaluation?.missing_information || []).length > 0 ||
              (evaluation?.conflicting_information || []).length > 0) && (
              <div className="finding-box warning" style={{ marginTop: 12 }}>
                <div className="eyebrow">MISSING &amp; CONFLICTING INFORMATION (TRIGGERS MANUAL REVIEW)</div>
                <ul>
                  {(evaluation?.missing_documents || []).map((d, i) => <li key={`md-${i}`}>Missing mandatory document: {d}</li>)}
                  {(evaluation?.missing_information || []).map((m, i) => <li key={`mi-${i}`}>{m}</li>)}
                  {(evaluation?.conflicting_information || []).map((c, i) => <li key={`ci-${i}`}>Conflict: {c}</li>)}
                </ul>
              </div>
            )}

            {(evaluation?.evidence_references || []).length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h4>Evidence References</h4>
                <div className="evidence-list">
                  {evaluation.evidence_references.map((ev, idx) => (
                    <div className="evidence-row" key={idx}>
                      <span className={`verif-tag ${ev.verification}`}>{ev.verification}</span>
                      <b>{ev.source}</b>
                      <span>{ev.detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-heading" style={{ marginBottom: 12 }}>
              <div>
                <div className="eyebrow">STEP 2 — DOCUMENT PROCESSING</div>
                <h3>Document Verification &amp; Extraction Results</h3>
              </div>
              <span className="subtle-tag">UPLOADED ≠ VERIFIED</span>
            </div>

            <div className="doc-verif-list">
              {documents.map((doc) => {
                const ext = extractions.find((x) => x.docType === doc.docType);
                return (
                  <div className="doc-verif-card" key={doc.docType}>
                    <div className="doc-verif-head">
                      <div>
                        <b>{doc.docLabel}</b>
                        <small>{doc.originalName || "No file uploaded"}</small>
                      </div>
                      <div className="detail-actions">
                        <span className={`status-badge ${doc.status === "Verified" ? "approved" : doc.status === "Uploaded" ? "pending" : "rejected"}`}>
                          {doc.status}
                        </span>
                        {doc.id && doc.status === "Uploaded" && (
                          <button className="secondary-btn sm" onClick={() => verifyDocument(doc.id)}>
                            <CheckCircle2 size={13} /> Mark Verified
                          </button>
                        )}
                      </div>
                    </div>
                    {ext && (
                      <div className="doc-ext-meta">
                        <span>Detected: <b>{ext.detectedDocType || "—"}</b></span>
                        <span>Reg ID: <b>{ext.extractedRegistration || "—"}</b></span>
                        <span>
                          Expiry: <b className={ext.isExpired ? "text-red" : ""}>{ext.extractedExpiryDate || "None found"} {ext.isExpired ? "(EXPIRED)" : ""}</b>
                        </span>
                        <span>Verification: <b>{ext.verificationState}</b></span>
                        {ext.inconsistencies?.length > 0 && (
                          <div className="text-red" style={{ gridColumn: "1 / -1" }}>
                            Inconsistencies: {ext.inconsistencies.join(" ")}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: 14 }}>
              <DocumentUpload
                supplierId={s.id}
                supplierName={s.name}
                authToken={localStorage.getItem("sg_token")}
                refreshTrigger={refreshTick}
                onUploadSuccess={async () => {
                  notify("Document uploaded, extracted, and supplier automatically re-evaluated.");
                  await onAfterMutation();
                }}
              />
            </div>
          </section>
        </div>

        <div className="detail-side">
          <section className="panel">
            <div className="eyebrow">DOCUMENTATION FLAGS</div>
            <h3>Required Compliance</h3>
            <DocRow label="GST registration" ok={s.gstSubmitted} />
            <DocRow label="Business licence" ok={s.licenceSubmitted} />
            <DocRow label="Required certifications" ok={s.certificationsSubmitted} />
            <DataRow label="Cert expiry" value={s.certExpiryDate || "Not recorded"} />
            <DataRow label="Licence expiry" value={s.licenceExpiryDate || "Not recorded"} />
          </section>

          <section className="panel">
            <div className="eyebrow">7-DOMAIN PROFILE SNAPSHOT</div>
            <h3>Enterprise Attributes</h3>
            <DataRow label="Financial / Credit" value={`${s.financialStability} (${s.creditRating || "BBB"})`} />
            <DataRow label="Revenue / Debt" value={`${s.annualRevenue || "Stable"} / ${s.debtLevel || "Moderate"}`} />
            <DataRow label="Delivery / Capacity" value={`${s.deliveryScore}% / ${s.productionCapacity || "Adequate"}`} />
            <DataRow label="Complaints / Defect" value={`${s.qualityComplaints} / ${s.defectRate ?? 1}%`} />
            <DataRow label="Cybersecurity" value={`${s.dataProtectionPractices || "Standard"} (${s.securityCertifications || "None"})`} />
            <DataRow label="ESG / Environmental" value={`${s.environmentalCompliance || "Compliant"} (ESG ${s.esgScore ?? 72})`} />
            <DataRow label="Reputation" value={`${s.yearsInOperation ?? 6} yrs · ${s.verifiedCustomerReviews ?? 4.1}/5`} />
            <DataRow label="Compliance" value={s.complianceStatus} />
          </section>

          <section className="panel">
            <div className="eyebrow">CONTACT DETAILS</div>
            <h3>Supplier Contact</h3>
            <DataRow label="Contact person" value={s.contactName || "—"} />
            <DataRow label="Email" value={s.email || "—"} />
            <DataRow label="Phone" value={s.phone || "—"} />
          </section>
        </div>
      </div>

      <section className="panel decision-panel">
        <div>
          <div className="eyebrow">ADMINISTRATOR CONTROLS</div>
          <h3>Approve, Reject, Request Review, or Override AI</h3>
          <p className="muted">
            AI recommends <b>{currentRecommendation || "Pending evaluation"}</b>.
            {user.role !== "admin" && " Overriding the AI recommendation requires an Administrator role."}
          </p>
        </div>
        <div className="decision-buttons">
          <button
            className="secondary-btn"
            disabled={submittingDecision}
            onClick={() => handleDecisionClick("NEEDS MANUAL REVIEW", "request-review")}
          >
            <FileCheck2 size={16} /> Request Review / Docs
          </button>
          <button
            className="danger-btn"
            disabled={submittingDecision}
            onClick={() => handleDecisionClick("REJECTED", "reject")}
          >
            <XCircle size={16} /> Reject Supplier
          </button>
          <button
            className="primary-btn"
            disabled={submittingDecision}
            onClick={() => handleDecisionClick("APPROVED", "approve")}
          >
            <CheckCircle2 size={16} /> Approve Supplier
          </button>
          <button className="danger-ghost" onClick={() => setShowDeleteInfo(true)} title="Deletion availability">
            <Trash2 size={16} /> Delete
          </button>
        </div>
      </section>

      {(auditHistory?.evaluations?.length > 0 || auditHistory?.decisions?.length > 0) && (
        <section className="panel history-panel">
          <div className="panel-heading" style={{ marginBottom: 10 }}>
            <div>
              <div className="eyebrow">IMMUTABLE AUDIT TRAIL</div>
              <h3>Evaluation &amp; Decision History</h3>
            </div>
            <span className="subtle-tag">
              {(auditHistory.evaluations?.length || 0) + (auditHistory.decisions?.length || 0)} RECORD(S)
            </span>
          </div>
          {(auditHistory.evaluations || []).map((ev) => (
            <div className="history-row detailed" key={`ev-${ev.id}`}>
              <div>
                <span className={`decision-pill sm ${decisionTone(ev.final_decision)}`}>{ev.final_decision}</span>
                {ev.is_override && <span className="override-tag"><Lock size={11} /> Override</span>}
              </div>
              <div className="history-body">
                <b>Score {ev.overall_score}/100 ({ev.risk_level}) · AI: {ev.ai_recommendation}</b>
                <small>
                  Trigger: {ev.trigger_type} · Actor: {ev.actor} · Policy: {ev.policy_version}
                  {ev.override_reason ? ` · Override reason: "${ev.override_reason}"` : ""}
                </small>
                <p>{ev.decision_reason}</p>
              </div>
              <small className="history-time">{new Date(ev.evaluation_date).toLocaleString()}</small>
            </div>
          ))}
          {(auditHistory.decisions || []).map((d) => (
            <div className="history-row" key={`dec-${d.id}`}>
              <b>{d.action}</b>
              <span>{d.actor}</span>
              <span>{d.note || "—"}</span>
              <small>{new Date(d.createdAt + (d.createdAt?.endsWith("Z") ? "" : "Z")).toLocaleString()}</small>
            </div>
          ))}
        </section>
      )}

      {showDeleteInfo && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowDeleteInfo(false); }}>
          <div className="modal" style={{ width: "min(520px, 100%)" }} role="dialog" aria-modal="true" aria-label="Delete supplier">
            <div className="modal-head">
              <div><div className="eyebrow">CONFIRM ACTION</div><h2>Delete supplier?</h2></div>
              <button className="icon-button" onClick={() => setShowDeleteInfo(false)} aria-label="Close dialog"><X size={19} /></button>
            </div>
            <p className="confirm-body">Deletion of &ldquo;{s.name}&rdquo; is not available: the current backend exposes no <b>DELETE /api/suppliers/:id</b> route (Member 1 owns server/index.js). Ask the backend owner to add the route, then this action can call it with confirmation. Nothing has been deleted.</p>
            <div className="modal-footer"><button className="primary-btn" onClick={() => setShowDeleteInfo(false)}>Understood</button></div>
          </div>
        </div>
      )}

      {overrideModal && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setOverrideModal(null); }}>
          <div className="modal" style={{ width: "min(520px, 100%)" }}>
            <div className="modal-head">
              <div>
                <div className="eyebrow">MANDATORY OVERRIDE AUDIT</div>
                <h2>Override AI Recommendation → {overrideModal.targetDecision}</h2>
                <p className="muted">
                  Current AI recommendation is <b>{currentRecommendation}</b>.
                  {user.role !== "admin"
                    ? " Only Administrators can submit overrides."
                    : " A written justification is required for compliance auditing."}
                </p>
              </div>
              <button className="icon-button" onClick={() => setOverrideModal(null)}><X /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitDecision(overrideModal.endpoint, {
                  reason: overrideReason,
                  comment: overrideComment,
                });
              }}
            >
              <Field label="Override reason" required>
                <input
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  required
                  placeholder="Provide specific evidence or executive sign-off reason..."
                />
              </Field>
              <div style={{ marginTop: 12 }}>
                <Field label="Additional administrator comments">
                  <input
                    value={overrideComment}
                    onChange={(e) => setOverrideComment(e.target.value)}
                    placeholder="Optional follow-up notes or conditions..."
                  />
                </Field>
              </div>
              <div className="modal-footer">
                <button type="button" className="secondary-btn" onClick={() => setOverrideModal(null)}>Cancel</button>
                <button
                  type="submit"
                  className="primary-btn"
                  disabled={submittingDecision || !overrideReason.trim() || user.role !== "admin"}
                >
                  {user.role !== "admin" ? "Admin Role Required" : submittingDecision ? "Recording..." : "Confirm Override"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function DocRow({ label, ok }) {
  return (
    <div className="doc-row">
      <div className={`doc-icon ${ok ? "ok" : "missing"}`}>{ok ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}</div>
      <span>{label}</span>
      <b className={ok ? "text-green" : "text-red"}>{ok ? "Submitted" : "Missing"}</b>
    </div>
  );
}

function DataRow({ label, value }) {
  return <div className="data-row"><span>{label}</span><b>{value}</b></div>;
}

function SupplierModal({ form, setForm, isEdit, onClose, onSubmit, busy }) {
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <div className="modal-head">
          <div>
            <div className="eyebrow">{isEdit ? "UPDATE SUPPLIER PROFILE" : "SUPPLIER ONBOARDING"}</div>
            <h2>{isEdit ? "Edit & Re-evaluate Supplier" : "Register a Supplier"}</h2>
            <p className="muted">Enter due diligence attributes across all seven evaluation domains.</p>
          </div>
          <button className="icon-button" onClick={onClose}><X /></button>
        </div>
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <Field label="Supplier name" required><input value={form.name} onChange={(e) => set("name", e.target.value)} required /></Field>
            <Field label="Registration number" required><input value={form.registrationNumber} onChange={(e) => set("registrationNumber", e.target.value)} required /></Field>
            <Field label="Business category" required>
              <select value={form.category} onChange={(e) => set("category", e.target.value)}>
                {["Precision parts", "Raw materials", "Electronic components", "Polymer components", "Fasteners", "Other"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Location"><input value={form.location} onChange={(e) => set("location", e.target.value)} /></Field>
            <Field label="Contact person"><input value={form.contactName} onChange={(e) => set("contactName", e.target.value)} /></Field>
            <Field label="Email"><input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></Field>
            <Field label="Delivery performance (%)"><input type="number" min="0" max="100" value={form.deliveryScore} onChange={(e) => set("deliveryScore", e.target.value)} /></Field>
            <Field label="Quality complaints"><input type="number" min="0" value={form.qualityComplaints} onChange={(e) => set("qualityComplaints", e.target.value)} /></Field>
            <Field label="Financial stability">
              <select value={form.financialStability} onChange={(e) => set("financialStability", e.target.value)}>
                <option>Good</option><option>Moderate</option><option>Poor</option>
              </select>
            </Field>
            <Field label="Compliance status">
              <select value={form.complianceStatus} onChange={(e) => set("complianceStatus", e.target.value)}>
                <option>Compliant</option><option>Under review</option><option>Non-compliant</option>
              </select>
            </Field>
          </div>

          <div className="form-section-label">DOCUMENTATION &amp; COMPLIANCE FLAGS</div>
          <div className="checkbox-grid">
            {[
              ["gstSubmitted", "GST registration"],
              ["licenceSubmitted", "Business licence"],
              ["certificationsSubmitted", "Required certifications"],
              ["mandatoryDocsVerified", "Docs verified (simulated)"],
              ["verifiedComplianceViolation", "Verified compliance violation"],
              ["sanctionsMatch", "Sanctions match"],
              ["sanctionsVerified", "Sanctions verified"],
            ].map(([k, l]) => (
              <label className="check-label" key={k}>
                <input type="checkbox" checked={!!form[k]} onChange={(e) => set(k, e.target.checked)} />
                <span>{l}</span>
              </label>
            ))}
          </div>

          <div className="form-section-label">7-DOMAIN EXTENDED ATTRIBUTES</div>
          <div className="form-grid">
            <Field label="Annual revenue">
              <select value={form.annualRevenue} onChange={(e) => set("annualRevenue", e.target.value)}>
                {["Growing", "Stable", "Volatile", "Declining", "Unknown"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Debt level">
              <select value={form.debtLevel} onChange={(e) => set("debtLevel", e.target.value)}>
                {["Low", "Moderate", "High", "Critical", "Unknown"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Credit rating">
              <select value={form.creditRating} onChange={(e) => set("creditRating", e.target.value)}>
                {["AAA", "AA", "A", "BBB", "BB", "B", "CCC", "Unrated"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Data protection">
              <select value={form.dataProtectionPractices} onChange={(e) => set("dataProtectionPractices", e.target.value)}>
                {["Strong", "Standard", "Basic", "None"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Environmental compliance">
              <select value={form.environmentalCompliance} onChange={(e) => set("environmentalCompliance", e.target.value)}>
                {["Compliant", "Partial", "Non-compliant", "Unknown"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Cert expiry date (YYYY-MM-DD)">
              <input value={form.certExpiryDate || ""} onChange={(e) => set("certExpiryDate", e.target.value)} placeholder="2027-12-31" />
            </Field>
            <Field label="Unverified allegations">
              <input value={form.unverifiedAllegations || ""} onChange={(e) => set("unverifiedAllegations", e.target.value)} placeholder="Optional unverified report..." />
            </Field>
            <Field label="Conflicting info notes">
              <input value={form.conflictingInfoNotes || ""} onChange={(e) => set("conflictingInfoNotes", e.target.value)} placeholder="Optional mismatch note..." />
            </Field>
          </div>

          <div className="modal-footer">
            <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
            <button className="primary-btn" disabled={busy}>
              {busy ? "Saving..." : isEdit ? "Save & Re-evaluate" : "Register & Evaluate"} <ChevronRight size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, required, children }) {
  return <label className="field"><span>{label}{required && " *"}</span>{children}</label>;
}

/* ===== M2 additive pages (Risk / Documents / AI Insights / Settings / Compare) ===== */
const DOC_FLAGS_M2 = [["gstSubmitted", "GST registration"], ["licenceSubmitted", "Business licence"], ["certificationsSubmitted", "Required certifications"]];
const DOC_LABELS_M2 = { gst_certificate: "GST Registration Certificate", business_licence: "Business Licence", required_certifications: "Required Certifications" };
const missingDocsM2 = (s) => DOC_FLAGS_M2.filter(([k]) => !s[k]).map(([, l]) => l);
const fmtDateM2 = (iso) => { if (!iso) return "—"; const d = new Date(iso); return isNaN(d) ? "—" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); };
function deriveFactorsM2(s) {
  const missing = missingDocsM2(s);
  const deliveryPts = s.deliveryScore >= 90 ? 0 : s.deliveryScore >= 75 ? 8 : s.deliveryScore >= 60 ? 14 : 20;
  return [
    { key: "docs", label: "Mandatory documents", detail: missing.length ? `Missing: ${missing.join(", ")}` : "All mandatory documents submitted", points: Math.min(30, missing.length * 10), max: 30 },
    { key: "quality", label: "Quality complaints", detail: `${s.qualityComplaints} complaint(s) recorded`, points: Math.min(25, (s.qualityComplaints || 0) * 8), max: 25 },
    { key: "delivery", label: "Delivery performance", detail: `${s.deliveryScore}% recorded performance`, points: deliveryPts, max: 20 },
    { key: "financial", label: "Financial stability", detail: `Rated ${s.financialStability}`, points: s.financialStability === "Poor" ? 15 : s.financialStability === "Moderate" ? 8 : 0, max: 15 },
    { key: "compliance", label: "Compliance status", detail: s.complianceStatus, points: s.complianceStatus === "Non-compliant" ? 10 : s.complianceStatus === "Under review" ? 5 : 0, max: 10 },
  ];
}
function ScoreRingM2({ supplier, size = 190 }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setMounted(true)); return () => cancelAnimationFrame(t); }, []);
  const r = 80, c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, supplier.score)) / 100;
  const color = supplier.risk === "High" ? "var(--red)" : supplier.risk === "Medium" ? "var(--amber)" : "var(--green)";
  return (
    <div className="score-ring" style={{ width: size, height: size }} role="img" aria-label={`Risk score ${supplier.score} of 100, ${supplier.risk} risk`}>
      <svg viewBox="0 0 190 190" width={size} height={size}>
        <circle cx="95" cy="95" r={r} className="ring-track" />
        <circle cx="95" cy="95" r={r} className="ring-value" stroke={color} strokeDasharray={c} strokeDashoffset={mounted ? c * (1 - pct) : c} />
      </svg>
      <div className="ring-center"><b>{supplier.score}</b><small>/ 100</small></div>
    </div>
  );
}
function RiskAssessmentPage({ suppliers, onOpenSupplier }) {
  const [pick, setPick] = useState(null);
  const s = suppliers.find((x) => x.id === pick) || suppliers.find((x) => x.risk === "High") || suppliers[0];
  if (!suppliers.length) return <div className="empty-state">No suppliers to assess yet. Add a supplier first — the risk engine scores it automatically on save.</div>;
  const factors = deriveFactorsM2(s); const missing = missingDocsM2(s);
  return (
    <div className="page-enter">
      <div className="page-head"><div><div className="eyebrow">RISK ASSESSMENT</div><h2>Deterministic risk scoring</h2><p className="muted">Scores are computed by the backend rules engine from recorded evidence. This page visualises that official result — it never recalculates it.</p></div>
        <label className="field inline-field"><span>Supplier</span><select value={s.id} onChange={(e) => setPick(Number(e.target.value))}>{suppliers.map((x) => <option key={x.id} value={x.id}>{x.name} — {x.risk} ({x.score})</option>)}</select></label></div>
      {missing.length > 0 && s.risk === "High" && <div className="override-banner" role="alert"><AlertTriangle size={22} /><div><b>Mandatory-document override:</b> {missing.join(", ")} not submitted. The rules engine forces <b>High</b> risk whenever any mandatory document is missing.</div></div>}
      <div className="risk-layout">
        <section className="panel risk-hero">
          <div className="eyebrow">OFFICIAL SCORE · BACKEND RESULT</div>
          <ScoreRingM2 supplier={s} size={240} />
          <RiskBadge risk={s.risk} />
          <p className="muted center">{s.name} · {s.category}</p>
          <div className="score-bands-mini vertical"><span className="on-low">0–29 Low</span><span className="on-med">30–59 Medium</span><span className="on-high">60–100 High</span></div>
          <button className="secondary-btn" onClick={() => onOpenSupplier(s)}>Open full supplier profile <ArrowUpRight size={15} /></button>
        </section>
        <section className="panel">
          <div className="eyebrow">FACTOR BREAKDOWN</div><h3>Contributing factors</h3>
          <p className="muted">Points shown use the published engine weights so you can audit the official <b>{s.score}</b> — the backend result at left remains authoritative.</p>
          <div className="factor-list big">
            {factors.map((f) => (
              <div className="factor-row" key={f.key}>
                <div className="factor-meta"><span>{f.label}</span><small>{f.detail}</small></div>
                <div className="factor-bar"><i style={{ width: `${f.max ? (f.points / f.max) * 100 : 0}%`, background: f.points === 0 ? "var(--green)" : f.points >= f.max * 0.7 ? "var(--red)" : "var(--amber)" }} /></div>
                <b className="factor-pts">{f.points}<span>/{f.max} pts</span></b>
              </div>
            ))}
          </div>
          <div className="panel-subhead">Assessment reasons (backend)</div>
          <div className="reason-list">{(s.reasons || []).map((r, i) => <div className="reason" key={i}><span className={`reason-dot ${r.severity}`} />{r.text}</div>)}</div>
          <div className="recommendation"><div><Activity size={16} /><b>Recommended next step</b></div><p>{s.recommendation}</p></div>
        </section>
      </div>
    </div>
  );
}
function AiExplanationPanelM2({ supplier }) {
  const [state, setState] = useState("idle"); const [result, setResult] = useState(null); const [err, setErr] = useState("");
  useEffect(() => { setState("idle"); setResult(null); setErr(""); }, [supplier?.id]);
  const generate = async () => {
    setState("loading"); setErr("");
    try { const r = await api(`/suppliers/${supplier.id}/ai-explanation`, { method: "POST", body: "{}" }); setResult(r); setState("done"); }
    catch (e) { setErr(e.message); setState("error"); }
  };
  return (
    <section className="panel ai-panel">
      <div className="panel-heading">
        <div><div className="eyebrow">AI INSIGHTS</div><h3>Gemini risk explanation</h3></div>
        {result && <span className={`ai-source ${result.source === "gemini" ? "gemini" : "fallback"}`}>{result.source === "gemini" ? <><Sparkles size={14} /> Gemini{result.model ? ` · ${result.model}` : ""}</> : <><Scale size={14} /> Rules-based fallback</>}</span>}
      </div>
      <p className="ai-trust"><ShieldCheck size={16} /> AI explains the result. The deterministic risk engine makes the assessment.</p>
      {state === "idle" && <div className="ai-idle">
        <p className="muted">Generate a plain-language explanation of this supplier&rsquo;s score, key factors and recommended action. The score itself never changes.</p>
        <button className="primary-btn" onClick={generate}><Sparkles size={16} /> Generate explanation</button>
      </div>}
      {state === "loading" && <div className="ai-thinking" role="status"><span className="dot" /><span className="dot" /><span className="dot" /><p>Gemini is explaining the deterministic assessment…</p></div>}
      {state === "error" && <div className="ai-idle"><div className="error-text">{err}</div><button className="secondary-btn" onClick={generate}><RefreshCw size={15} /> Retry</button></div>}
      {state === "done" && result && <div className="ai-result page-enter">
        <p className="ai-text">{result.explanation}</p>
        {result.keyFactors?.length > 0 && <><div className="panel-subhead">Key factors</div><ul className="ai-factors">{result.keyFactors.map((f, i) => <li key={i}><i />{f}</li>)}</ul></>}
        {result.recommendedAction && <div className="recommendation"><div><Activity size={16} /><b>Recommended action (from the rules engine)</b></div><p>{result.recommendedAction}</p></div>}
        <button className="text-btn" onClick={generate}><RefreshCw size={14} /> Regenerate</button>
      </div>}
    </section>
  );
}
function AiInsightsPage({ suppliers, initialId, onOpenSupplier }) {
  const [pick, setPick] = useState(initialId || null);
  useEffect(() => { if (initialId) setPick(initialId); }, [initialId]);
  const supplier = suppliers.find((x) => x.id === pick) || suppliers[0];
  if (!suppliers.length) return <div className="empty-state">No suppliers yet. Add a supplier, then generate its AI explanation here.</div>;
  return (
    <div className="page-enter">
      <div className="page-head"><div><div className="eyebrow">AI INSIGHTS</div><h2>Explainable risk, in plain language</h2><p className="muted">Gemini explains the deterministic assessment. It cannot change the score, the risk band, or the recommendation.</p></div>
        <label className="field inline-field"><span>Supplier</span><select value={supplier.id} onChange={(e) => setPick(Number(e.target.value))}>{suppliers.map((x) => <option key={x.id} value={x.id}>{x.name} — {x.risk} ({x.score})</option>)}</select></label></div>
      <div className="insights-layout">
        <section className="panel risk-hero compact">
          <ScoreRingM2 supplier={supplier} size={170} /><RiskBadge risk={supplier.risk} />
          <p className="muted center">{supplier.name}</p>
          <button className="secondary-btn" onClick={() => onOpenSupplier(supplier)}>Open supplier profile <ArrowUpRight size={15} /></button>
        </section>
        <AiExplanationPanelM2 supplier={supplier} />
      </div>
    </div>
  );
}
async function downloadDocM2(supplierId, doc) {
  const token = localStorage.getItem("sg_token");
  const res = await fetch(`/api/suppliers/${supplierId}/documents/${doc.id}/download`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || "Download failed."); }
  const blob = await res.blob(); const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = doc.originalName || "document"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function DocumentsPageM2({ suppliers, initialId, notify, onAfterChange }) {
  const [supplierId, setSupplierId] = useState(initialId || null);
  const [docs, setDocs] = useState(null); const [docErr, setDocErr] = useState(""); const [refreshTick, setRefreshTick] = useState(0);
  const [verifyingId, setVerifyingId] = useState(null);
  const supplier = suppliers.find((x) => x.id === supplierId) || suppliers[0];
  useEffect(() => { if (initialId) setSupplierId(initialId); }, [initialId]);
  useEffect(() => {
    if (!supplier?.id) return;
    let live = true;
    api(`/suppliers/${supplier.id}/documents`).then((d) => { if (live) { setDocs(Array.isArray(d) ? d : (d.documents || [])); setDocErr(""); } }).catch((e) => { if (live) { setDocErr(e.message); setDocs([]); } });
    return () => { live = false; };
  }, [supplier?.id, refreshTick]);
  const counts = { Missing: 0, Uploaded: 0, Verified: 0 };
  (docs || []).forEach((d) => { if (counts[d.status] !== undefined) counts[d.status]++; });
  const pendingVerify = (docs || []).filter((d) => d.status === "Uploaded");
  const verifiedDocs = (docs || []).filter((d) => d.status === "Verified");
  const verify = async (doc) => {
    setVerifyingId(doc.id);
    try { await api(`/suppliers/${supplier.id}/documents/${doc.id}/status`, { method: "PATCH", body: JSON.stringify({ status: "Verified" }) }); notify("Document marked Verified and supplier automatically re-evaluated."); setRefreshTick((t) => t + 1); if (onAfterChange) await onAfterChange(); }
    catch (e) { notify(e.message); }
    finally { setVerifyingId(null); }
  };
  if (!suppliers.length) return <div className="empty-state">No suppliers yet. Register a supplier, then upload its compliance documents here.</div>;
  return (
    <div className="page-enter">
      <div className="page-head"><div><div className="eyebrow">DOCUMENTS</div><h2>Compliance document workspace</h2><p className="muted">Uploads start as <b>Uploaded (pending verification)</b> — nothing is marked Verified until a reviewer confirms it. Verifying a document automatically re-evaluates the supplier.</p></div>
        <label className="field inline-field"><span>Supplier</span><select value={supplier.id} onChange={(e) => setSupplierId(Number(e.target.value))}>{suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>
      <div className="doc-summary-row">
        <div className="doc-summary-card missing"><b>{counts.Missing}</b><span>Missing</span></div>
        <div className="doc-summary-card uploaded"><b>{counts.Uploaded}</b><span>Uploaded · pending verification</span></div>
        <div className="doc-summary-card verified"><b>{counts.Verified}</b><span>Verified</span></div>
      </div>
      {docErr && <div className="error-text" role="alert">{docErr}</div>}
      <div className="documents-embed">
        <DocumentUpload supplierId={supplier.id} supplierName={supplier.name} authToken={localStorage.getItem("sg_token")} refreshTrigger={refreshTick}
          onUploadSuccess={async () => { notify("Document uploaded — status: Uploaded (pending verification)."); setRefreshTick((t) => t + 1); if (onAfterChange) await onAfterChange(); }}
          onStatusChange={() => setRefreshTick((t) => t + 1)} onError={(e) => notify(e.message)} />
      </div>
      <section className="panel">
        <div className="panel-heading"><div><div className="eyebrow">VERIFICATION QUEUE</div><h3>Uploaded documents awaiting review</h3></div><span className="subtle-tag">{pendingVerify.length} PENDING</span></div>
        {docs === null ? <p className="muted pad">Loading documents…</p> : pendingVerify.length === 0 ? <p className="muted pad">Nothing awaiting verification for this supplier.</p> :
          pendingVerify.map((d) => (
            <div className="verify-row" key={d.id}>
              <FileText size={18} />
              <div className="verify-meta"><b>{DOC_LABELS_M2[d.docType] || d.docType}</b><small>{d.originalName} · uploaded by {d.uploadedBy || "—"} · {fmtDateM2(d.createdAt)}</small></div>
              <span className="status-badge pending">Uploaded</span>
              {d.id && <button className="secondary-btn sm" onClick={() => downloadDocM2(supplier.id, d).catch((e) => notify(e.message))}><Download size={14} /> Download</button>}
              <button className="primary-btn sm" disabled={verifyingId === d.id} onClick={() => verify(d)}>{verifyingId === d.id ? <span className="spinner" /> : <CheckCircle2 size={15} />} Mark verified</button>
            </div>
          ))}
        {verifiedDocs.length > 0 && <>
          <div className="panel-subhead">Verified documents</div>
          {verifiedDocs.map((d) => (
            <div className="verify-row" key={d.id}>
              <CheckCircle2 size={18} className="text-green" />
              <div className="verify-meta"><b>{DOC_LABELS_M2[d.docType] || d.docType}</b><small>{d.originalName} · {fmtDateM2(d.createdAt)}</small></div>
              <span className="status-badge approved">Verified</span>
              {d.id && <button className="secondary-btn sm" onClick={() => downloadDocM2(supplier.id, d).catch((e) => notify(e.message))}><Download size={14} /> Download</button>}
            </div>
          ))}
        </>}
      </section>
    </div>
  );
}
function SettingsPageM2({ user, onLogout, onGoPage }) {
  const [landing, setLanding] = useState(() => { try { return JSON.parse(localStorage.getItem("sg_prefs") || "{}").landing || "dashboard"; } catch { return "dashboard"; } });
  const [saved, setSaved] = useState(false);
  const applyLanding = (v) => {
    setLanding(v);
    try { const p = JSON.parse(localStorage.getItem("sg_prefs") || "{}"); p.landing = v; localStorage.setItem("sg_prefs", JSON.stringify(p)); } catch { localStorage.setItem("sg_prefs", JSON.stringify({ landing: v })); }
    setSaved(true); setTimeout(() => setSaved(false), 1800); onGoPage(v);
  };
  return (
    <div className="page-enter narrow">
      <div className="page-head"><div><div className="eyebrow">SETTINGS</div><h2>Workspace settings</h2><p className="muted">Your start-page preference is stored locally in this browser (the backend has no settings endpoint, so nothing here changes server data). It applies now and on your next sign-in.</p></div></div>
      <section className="panel">
        <div className="eyebrow">SIGNED-IN ACCOUNT</div><h3>Your profile</h3>
        <div className="profile-card">
          <div className="avatar lg">{user.name.split(" ").map((x) => x[0]).join("").slice(0, 2)}</div>
          <div><b>{user.name}</b><small>{user.email}</small><span className="role-tag">{user.role === "admin" ? "Administrator" : "Procurement manager"}</span></div>
        </div>
        <div className="data-rows">
          <div className="data-row"><span>Role</span><b>{user.role === "admin" ? "Administrator — full access" : "Procurement manager"}</b></div>
          <div className="data-row"><span>Session</span><b>Protected · sign-in token expires after 8 hours</b></div>
          <div className="data-row"><span>Permissions</span><b>Create, edit, decide, upload &amp; verify documents</b></div>
        </div>
        <button className="danger-btn" onClick={onLogout}><LogOut size={16} /> Sign out</button>
      </section>
      <section className="panel">
        <div className="eyebrow">PREFERENCES</div><h3>This browser</h3>
        <label className="field"><span>Start page after sign-in</span>
          <select value={landing} onChange={(e) => applyLanding(e.target.value)}>
            <option value="dashboard">Overview</option><option value="suppliers">Suppliers</option><option value="risk">Risk Assessment</option><option value="documents">Documents</option><option value="insights">AI Insights</option><option value="decisions">Decision Center</option>
          </select></label>
        {saved && <div className="saved-note"><CheckCircle2 size={15} /> Saved — opening that page now</div>}
        <p className="muted pad">Animations automatically respect your operating system&rsquo;s reduced-motion setting.</p>
      </section>
    </div>
  );
}
function CompareModalM2({ suppliers, onClose, onOpen }) {
  const rows = [
    ["Risk score", (s) => `${s.score} / 100`], ["Risk category", (s) => s.risk], ["Approval status", (s) => s.status],
    ["Documents submitted", (s) => `${DOC_FLAGS_M2.filter(([k]) => s[k]).length} of 3`], ["Delivery performance", (s) => `${s.deliveryScore}%`],
    ["Quality complaints", (s) => s.qualityComplaints], ["Financial stability", (s) => s.financialStability],
    ["Compliance", (s) => s.complianceStatus], ["Category", (s) => s.category], ["Location", (s) => s.location || "—"],
  ];
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal wide" role="dialog" aria-modal="true" aria-label="Supplier comparison">
        <div className="modal-head">
          <div><div className="eyebrow">SIDE BY SIDE</div><h2>Supplier comparison</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        </div>
        <div className="table-scroll"><table className="compare-table">
          <thead><tr><th>Attribute</th>{suppliers.map((s) => <th key={s.id}><button className="text-btn strong" onClick={() => onOpen(s)}>{s.name} <ArrowUpRight size={14} /></button></th>)}</tr></thead>
          <tbody>
            <tr><td className="attr">Score ring</td>{suppliers.map((s) => <td key={s.id}><ScoreRingM2 supplier={s} size={110} /></td>)}</tr>
            {rows.map(([label, get]) => <tr key={label}><td className="attr">{label}</td>{suppliers.map((s) => <td key={s.id}>{label === "Risk category" ? <RiskBadge risk={s.risk} /> : label === "Approval status" ? <StatusBadge status={s.status} /> : get(s)}</td>)}</tr>)}
            <tr><td className="attr">Missing documents</td>{suppliers.map((s) => <td key={s.id}>{missingDocsM2(s).length ? missingDocsM2(s).join(", ") : "None"}</td>)}</tr>
          </tbody></table></div>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
