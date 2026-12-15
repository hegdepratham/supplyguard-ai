# SupplyGuard — 2-Minute Judge Demo Pitch & Live Sequence

## Spoken Script (~2 minutes / ~280 words)

> **1. The Problem (0:00–0:20)**
> Every manufacturing and procurement team faces the same bottleneck: onboarding a new supplier means chasing GST filings, business licences, quality records, and delivery history across spreadsheets and emails. When that check is manual or rushed, one unverified supplier missing a mandatory licence can cause factory stoppages, compliance penalties, or costly defects.
>
> **2. How SupplyGuard Solves It (0:20–0:40)**
> SupplyGuard is an intelligent supplier due-diligence workspace built for procurement teams. It brings role-based access, mandatory document tracking, transparent risk scoring, AI-assisted explanations, and a recorded approval audit trail into one simple workflow.
>
> **3. Document Verification & Deterministic Risk Scoring (0:40–1:15)**
> When a supplier is registered, SupplyGuard checks three mandatory compliance gates—GST registration, business licence, and required certifications—alongside delivery performance, quality complaints, financial stability, and compliance status.
> Instead of an opaque black box, our deterministic rules engine computes a clear 0-to-100 risk score and classifies the supplier as Low, Medium, or High risk, with plain-English reasons explaining every single point. Crucially, if any mandatory document is missing, SupplyGuard automatically enforces a High-risk override—no good delivery score can hide missing compliance paperwork.
>
> **4. AI Explanations with Guardrails (1:15–1:35)**
> On the backend, SupplyGuard also pairs that deterministic assessment with a Gemini explanation service that summarizes key risk factors for busy managers—while strictly preventing AI from altering the score, changing the risk tier, or approving a supplier. If the AI service is offline, the system falls back seamlessly to rule-based explanations.
>
> **5. Approval Workflow & Business Impact (1:35–2:00)**
> Finally, procurement managers can approve Low- or Medium-risk suppliers, request missing documents, or reject risky vendors—while High-risk approval is blocked in both the UI and the backend API, and every decision is logged in an immutable database audit trail. The result: faster onboarding for reliable vendors, zero silent compliance gaps, and complete audit readiness.

---

## Suggested Live-Demo Sequence (Using the 3 Demo Suppliers)

1. **Sign In & Overview (`0:15`):**
   - Log in at `http://localhost:5173` as `admin@supplyguard.demo` (`demo1234`).
   - Briefly show the Overview dashboard (`Total`, `Approved`, `Pending review`, `High risk` cards and the Risk Distribution donut).
2. **Supplier A — Low Risk (`0:30`):**
   - Go to **Suppliers** → **Add supplier** and enter **Kaveri Precision Engineering** (all 3 docs checked, `97%` delivery, `0` complaints, `Good` financial, `Compliant`).
   - Show result: **Score `0` — `Low risk`**, reason *"Documentation is complete and recorded performance is within target."*
   - Click **Approve supplier** → status updates to `Approved`.
3. **Supplier B — Medium Risk (`0:30`):**
   - Click **Add supplier** and enter **Deccan Polymer Works** (all 3 docs checked, `82%` delivery, `2` complaints, `Moderate` financial, `Compliant`).
   - Show result: **Score `32` — `Medium risk`**, with three clear reasons (`2 quality complaint(s)`, `82% delivery`, `Moderate financial stability`).
   - Click **Request documents** to log a clarification request.
4. **Supplier C — High Risk & Guardrail (`0:35`):**
   - Click **Add supplier** and enter **Vindhya Industrial Metals** (`GST` and `Business licence` unchecked, `54%` delivery, `4` complaints, `Poor` financial, `Non-compliant`).
   - Show result: **Score `90` — `High risk`**, all 6 high-severity flags listed, and **Approve supplier** is **disabled** (blocked on both UI and backend API).
   - Click **Reject supplier** (or **Request documents**), then navigate back to **Overview** to show the updated `Total` and `High risk` dashboard counts.

*(Note: Keep the demo focused on **Add supplier** + **Approve / Request documents / Reject** + **Overview**. Avoid clicking **Edit assessment** unless M2 updates `src/main.jsx` to call `PATCH` before code freeze; if showing **Decision history**, navigate back to the supplier list and re-open the supplier so the audit trail refreshes.)*
