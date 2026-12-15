import React, { useMemo, useState } from "react";
import {
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Search,
  ChevronRight,
  Clock3,
  Cpu,
  Play,
  Activity,
  FileWarning,
} from "lucide-react";

export const EVALUATION_STAGES = [
  "Analyzing supplier profile",
  "Verifying documentation",
  "Evaluating financial stability",
  "Checking compliance",
  "Assessing operational capabilities",
  "Calculating supplier risk",
  "Generating final decision",
];

const CATEGORY_LABELS = {
  financial: "Financial Stability",
  compliance: "Compliance & Legal",
  operational: "Operational Capability",
  quality: "Quality Assessment",
  cybersecurity: "Cybersecurity",
  sustainability: "ESG & Sustainability",
  reputation: "Reputation & Reliability",
};

export function decisionTone(decision) {
  if (decision === "APPROVED") return "approved";
  if (decision === "REJECTED") return "rejected";
  return "review";
}

export function LiveEvaluationStepper({ activeStageIndex, running, supplierName, lastResult }) {
  if (!running && !lastResult) return null;
  const completedAll = !running && lastResult;

  return (
    <section className="panel live-eval-panel" aria-live="polite">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">LIVE AI EVALUATION ENGINE</div>
          <h3>
            {running
              ? `Evaluating ${supplierName || "supplier"}...`
              : `Completed evaluation for ${lastResult?.supplier?.name || supplierName || "supplier"}`}
          </h3>
        </div>
        {completedAll ? (
          <span className={`decision-pill ${decisionTone(lastResult.evaluation?.decision)}`}>
            {lastResult.evaluation?.decision} · {lastResult.evaluation?.overall_score}/100
          </span>
        ) : (
          <span className="subtle-tag">7-STAGE PIPELINE ACTIVE</span>
        )}
      </div>

      <div className="stage-progress-track">
        <div
          className="stage-progress-fill"
          style={{
            width: `${completedAll ? 100 : Math.min(95, Math.round(((activeStageIndex + 1) / EVALUATION_STAGES.length) * 100))}%`,
          }}
        />
      </div>

      <div className="stage-grid">
        {EVALUATION_STAGES.map((label, idx) => {
          const isDone = completedAll || idx < activeStageIndex;
          const isCurrent = running && idx === activeStageIndex;
          return (
            <div
              key={label}
              className={`stage-step ${isDone ? "done" : isCurrent ? "running" : "pending"}`}
            >
              <div className="stage-icon">
                {isDone ? (
                  <CheckCircle2 size={15} />
                ) : isCurrent ? (
                  <RefreshCw size={15} className="spin" />
                ) : (
                  <span>{idx + 1}</span>
                )}
              </div>
              <div className="stage-text">
                <b>Stage {idx + 1}</b>
                <small>{label}</small>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function CategoryScoreBars({ categoryScores = {} }) {
  return (
    <div className="category-bars">
      {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
        const val = Number(categoryScores?.[key] ?? 0);
        const tone = val >= 80 ? "low" : val >= 60 ? "medium" : "high";
        return (
          <div className="cat-bar-row" key={key}>
            <div className="cat-bar-meta">
              <span>{label}</span>
              <b>{val}/100</b>
            </div>
            <div className="cat-bar-track">
              <i className={tone} style={{ width: `${Math.max(0, Math.min(100, val))}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function DecisionCenter({
  analytics,
  decisionsList,
  onOpenSupplier,
  onEvaluateSupplier,
  onRunDemoScenarios,
  liveEvalState,
  busyDemo,
}) {
  const [query, setQuery] = useState("");
  const [decisionFilter, setDecisionFilter] = useState("ALL");
  const [riskFilter, setRiskFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return (decisionsList || []).filter((item) => {
      if (query) {
        const q = query.toLowerCase();
        const hit = [item.name, item.category, item.registrationNumber, item.location].some((v) =>
          String(v || "").toLowerCase().includes(q)
        );
        if (!hit) return false;
      }
      if (decisionFilter !== "ALL" && item.decision !== decisionFilter) return false;
      if (riskFilter !== "ALL" && item.risk_level !== riskFilter) return false;
      return true;
    });
  }, [decisionsList, query, decisionFilter, riskFilter]);

  return (
    <div className="decision-center">
      <div className="directory-head">
        <div>
          <div className="eyebrow">ENTERPRISE AUTOMATED PROCUREMENT</div>
          <h2>Automated Decision Center</h2>
          <p className="muted">
            Deterministic 7-domain compliance scoring paired with Gemini AI evidence intelligence.
            Policy: <b>{analytics?.policyVersion || "SG-POLICY-2026.1"}</b>
          </p>
        </div>
        <div className="detail-actions">
          <button className="primary-btn" onClick={onRunDemoScenarios} disabled={busyDemo || liveEvalState.running}>
            <Play size={15} /> {busyDemo ? "Running demo scenarios..." : "Seed & Run 3 Demo Scenarios"}
          </button>
        </div>
      </div>

      <div className="sim-banner">
        <AlertTriangle size={16} />
        <div>
          <b>Simulated Demonstration Environment:</b> Seeded suppliers and demo scenarios represent simulated procurement profiles and do not verify live external government/sanctions registries. Missing or unverified evidence never auto-approves or auto-rejects.
        </div>
      </div>

      <div className="metric-grid six-col">
        <div className="metric-card compact">
          <div className="metric-icon blue"><Cpu size={16} /></div>
          <div className="metric-label">Total Evaluated</div>
          <div className="metric-value">{analytics?.totalEvaluated ?? 0}</div>
          <div className="metric-note">of {analytics?.totalSuppliers ?? 0} registered</div>
        </div>
        <div className="metric-card compact">
          <div className="metric-icon green"><CheckCircle2 size={16} /></div>
          <div className="metric-label">Auto-Approved</div>
          <div className="metric-value">{analytics?.approvedCount ?? 0}</div>
          <div className="metric-note">{analytics?.autoApprovedCount ?? 0} automated</div>
        </div>
        <div className="metric-card compact">
          <div className="metric-icon red"><XCircle size={16} /></div>
          <div className="metric-label">Auto-Rejected</div>
          <div className="metric-value">{analytics?.rejectedCount ?? 0}</div>
          <div className="metric-note">{analytics?.autoRejectedCount ?? 0} disqualifying</div>
        </div>
        <div className="metric-card compact">
          <div className="metric-icon amber"><Clock3 size={16} /></div>
          <div className="metric-label">Manual Review</div>
          <div className="metric-value">{analytics?.manualReviewCount ?? 0}</div>
          <div className="metric-note">Awaiting verification</div>
        </div>
        <div className="metric-card compact">
          <div className="metric-icon blue"><Activity size={16} /></div>
          <div className="metric-label">Avg Risk Score</div>
          <div className="metric-value">{analytics?.averageRiskScore ?? 0}</div>
          <div className="metric-note">Avg quality: {analytics?.averageScore ?? 0}/100</div>
        </div>
        <div className="metric-card compact">
          <div className="metric-icon green"><ShieldCheck size={16} /></div>
          <div className="metric-label">Approval Rate</div>
          <div className="metric-value">{analytics?.approvalRate ?? 0}%</div>
          <div className="metric-note">Across evaluated suppliers</div>
        </div>
      </div>

      <LiveEvaluationStepper
        activeStageIndex={liveEvalState.stageIndex}
        running={liveEvalState.running}
        supplierName={liveEvalState.supplierName}
        lastResult={liveEvalState.lastResult}
      />

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">SEVEN EVALUATION DOMAINS</div>
              <h3>Portfolio Category Averages</h3>
            </div>
            <span className="subtle-tag">0–100 HEALTH INDEX</span>
          </div>
          <div style={{ marginTop: 14 }}>
            <CategoryScoreBars categoryScores={analytics?.categoryAverages} />
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">DECISION POLICY THRESHOLDS</div>
              <h3>Mandatory Guardrails</h3>
            </div>
            <span className="subtle-tag">{analytics?.policyVersion || "SG-POLICY-2026.1"}</span>
          </div>
          <ul className="policy-rules-list">
            <li><span className="rule-dot green" /><b>80–100:</b> Eligible for <b>APPROVED</b> only if all mandatory checks &amp; verifications pass.</li>
            <li><span className="rule-dot amber" /><b>60–79:</b> Routed to <b>NEEDS MANUAL REVIEW</b> for procurement due diligence.</li>
            <li><span className="rule-dot red" /><b>&lt; 60 / Verified Violation:</b> <b>REJECTED</b> only with verified disqualifying or adverse evidence.</li>
            <li><span className="rule-dot amber" /><b>Missing / Unverified / Conflicting Info:</b> Never triggers auto-approval or sole-reason rejection; routes to <b>NEEDS MANUAL REVIEW</b>.</li>
          </ul>
        </section>
      </div>

      <div className="filter-bar">
        <div className="search-box">
          <Search size={17} />
          <input
            placeholder="Filter evaluated suppliers by name, registration, or category..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)}>
          <option value="ALL">All Decisions</option>
          <option value="APPROVED">Approved</option>
          <option value="NEEDS MANUAL REVIEW">Needs Manual Review</option>
          <option value="REJECTED">Rejected</option>
          <option value="PENDING EVALUATION">Pending Evaluation</option>
        </select>
        <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
          <option value="ALL">All Risk Levels</option>
          <option value="LOW">Low Risk</option>
          <option value="MEDIUM">Medium Risk</option>
          <option value="HIGH">High Risk</option>
        </select>
      </div>

      <div className="decision-cards-grid">
        {filtered.map((item) => {
          const ev = item.evaluation;
          const decision = ev?.final_decision || item.decision || "PENDING EVALUATION";
          const tone = decisionTone(decision);
          const factors = [
            ...(ev?.negative_findings || []),
            ...(ev?.conflicting_information || []),
            ...(ev?.missing_documents || []).map((d) => `Missing: ${d}`),
          ].slice(0, 3);
          const fallbackFactors = factors.length
            ? factors
            : (ev?.positive_findings || item.reasons?.map((r) => r.text) || []).slice(0, 2);

          return (
            <article className={`panel decision-card border-${tone}`} key={item.id}>
              <div className="decision-card-head">
                <div className="supplier-cell">
                  <div className="supplier-logo">
                    {item.name.split(" ").map((x) => x[0]).join("").slice(0, 2)}
                  </div>
                  <div>
                    <b>{item.name}</b>
                    <small>{item.category} · {item.registrationNumber}</small>
                  </div>
                </div>
                <span className={`decision-pill ${tone}`}>{decision}</span>
              </div>

              <div className="decision-card-scores">
                <div className="score-pill-box">
                  <small>OVERALL SCORE</small>
                  <b>{ev?.overall_score ?? item.overall_score ?? "—"}<span>/100</span></b>
                </div>
                <div className="score-pill-box">
                  <small>RISK LEVEL</small>
                  <span className={`risk-badge ${(ev?.risk_level || item.risk || "medium").toLowerCase()}`}>
                    <i />{ev?.risk_level || item.risk?.toUpperCase()}
                  </span>
                </div>
                <div className="score-pill-box">
                  <small>CONFIDENCE</small>
                  <b>{ev?.confidence ? `${Math.round(ev.confidence * 100)}%` : "—"}</b>
                </div>
              </div>

              <div className="decision-card-factors">
                <div className="eyebrow">KEY FACTORS</div>
                <ul>
                  {fallbackFactors.map((f, idx) => (
                    <li key={idx}>{f}</li>
                  ))}
                </ul>
              </div>

              <p className="decision-card-ai">
                <Sparkles size={13} />
                <span>{ev?.ai_summary || ev?.decision_reason || "Not yet evaluated with the 7-domain engine."}</span>
              </p>

              <div className="decision-card-foot">
                <small>
                  {ev?.evaluation_date
                    ? `Evaluated ${new Date(ev.evaluation_date).toLocaleString()}`
                    : "Preview only"}
                  {item.isSimulated ? " · Simulated" : ""}
                </small>
                <div className="decision-card-actions">
                  <button
                    className="secondary-btn sm"
                    disabled={liveEvalState.running}
                    onClick={() => onEvaluateSupplier(item)}
                  >
                    <RefreshCw size={13} /> {ev ? "Re-evaluate" : "Evaluate"}
                  </button>
                  <button className="primary-btn sm" onClick={() => onOpenSupplier(item)}>
                    Details <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {!filtered.length && (
        <div className="panel empty-state">
          <FileWarning size={20} style={{ marginBottom: 6 }} />
          <div>No suppliers match the selected decision or risk filters.</div>
        </div>
      )}
    </div>
  );
}
