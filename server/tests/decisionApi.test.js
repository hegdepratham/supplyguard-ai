import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, proc) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(`Test server exited early with code ${proc.exitCode}`);
    }
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // Wait for listen.
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Timed out waiting for test server health check");
}

async function requestJson(baseUrl, route, options = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

test("Automated Supplier Decision Engine API, overrides, re-evaluation, and audit trail", async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "supplyguard-decision-api-"));
  const dbPath = path.join(tempDir, "decision-test.db");
  const uploadsDir = path.join(tempDir, "uploads");
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const proc = spawn(process.execPath, ["server/index.js"], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      UPLOADS_DIR: uploadsDir,
      JWT_SECRET: "decision-test-secret",
      GEMINI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  t.after(async () => {
    if (proc.exitCode === null) {
      const exited = new Promise((resolve) => proc.once("exit", resolve));
      proc.kill();
      await exited;
    }
    fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  await waitForHealth(baseUrl, proc);

  const adminLogin = await requestJson(baseUrl, "/api/login", {
    method: "POST",
    body: JSON.stringify({ email: "admin@supplyguard.demo", password: "demo1234" }),
  });
  const adminHeaders = { Authorization: `Bearer ${adminLogin.body.token}` };

  const mgrLogin = await requestJson(baseUrl, "/api/login", {
    method: "POST",
    body: JSON.stringify({ email: "manager@supplyguard.demo", password: "demo1234" }),
  });
  const mgrHeaders = { Authorization: `Bearer ${mgrLogin.body.token}` };

  await t.test("demo scenarios evaluate all three outcomes (APPROVED, REJECTED, NEEDS MANUAL REVIEW)", async () => {
    const demo = await requestJson(baseUrl, "/api/demo/decision-scenarios", {
      method: "POST",
      headers: adminHeaders,
    });
    assert.equal(demo.status, 200);
    assert.equal(demo.body.count, 3);
    const decisions = demo.body.results.map((r) => r.evaluation.final_decision);
    assert.deepEqual(decisions, ["APPROVED", "REJECTED", "NEEDS MANUAL REVIEW"]);

    const analytics = await requestJson(baseUrl, "/api/analytics/supplier-decisions", { headers: adminHeaders });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.body.approvedCount, 1);
    assert.equal(analytics.body.rejectedCount, 1);
    assert.equal(analytics.body.manualReviewCount, 1);

    const notifs = await requestJson(baseUrl, "/api/notifications", { headers: adminHeaders });
    assert.equal(notifs.status, 200);
    assert.ok(notifs.body.items.length >= 3);
  });

  await t.test("prevents duplicate evaluations when evidence has not changed", async () => {
    const list = await requestJson(baseUrl, "/api/suppliers/decisions", { headers: adminHeaders });
    const approvedSupplier = list.body.find((s) => s.decision === "APPROVED");
    assert.ok(approvedSupplier);

    const dup = await requestJson(baseUrl, "/api/suppliers/evaluate", {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ supplierId: approvedSupplier.id }),
    });
    assert.equal(dup.status, 200);
    assert.equal(dup.body.deduplicated, true);
  });

  await t.test("enforces admin-only overrides with mandatory written reason and logs audit history", async () => {
    const list = await requestJson(baseUrl, "/api/suppliers/decisions", { headers: adminHeaders });
    const rejectedSupplier = list.body.find((s) => s.decision === "REJECTED");
    assert.ok(rejectedSupplier);

    const mgrOverride = await requestJson(baseUrl, `/api/suppliers/${rejectedSupplier.id}/approve`, {
      method: "POST",
      headers: mgrHeaders,
      body: JSON.stringify({ reason: "Manager trying to override" }),
    });
    assert.equal(mgrOverride.status, 403);

    const missingReason = await requestJson(baseUrl, `/api/suppliers/${rejectedSupplier.id}/approve`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ reason: "   " }),
    });
    assert.equal(missingReason.status, 400);

    const adminOverride = await requestJson(baseUrl, `/api/suppliers/${rejectedSupplier.id}/approve`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        reason: "Executive compliance waiver granted after remediation audit.",
        comment: "Re-audit scheduled in 30 days.",
      }),
    });
    assert.equal(adminOverride.status, 200);
    assert.equal(adminOverride.body.evaluation.final_decision, "APPROVED");
    assert.equal(adminOverride.body.evaluation.is_override, true);
    assert.match(adminOverride.body.evaluation.override_reason, /Executive compliance waiver/);

    const audit = await requestJson(baseUrl, `/api/suppliers/${rejectedSupplier.id}/audit-history`, {
      headers: adminHeaders,
    });
    assert.equal(audit.status, 200);
    assert.ok(audit.body.evaluations.length >= 2);
    assert.equal(audit.body.evaluations[0].is_override, true);
  });

  await t.test("automatically re-evaluates supplier on document upload and admin reassessment", async () => {
    const list = await requestJson(baseUrl, "/api/suppliers/decisions", { headers: adminHeaders });
    const reviewSupplier = list.body.find((s) => s.decision === "NEEDS MANUAL REVIEW");
    assert.ok(reviewSupplier);

    const pdfBytes = Buffer.from(
      "%PDF-1.4\n1 0 obj\n<<>>\nendobj\nstream\n(GST Registration Certificate Valid Until: 2024-01-01) Tj\nendstream\n%%EOF\n"
    );
    const form = new FormData();
    form.append("docType", "gst_certificate");
    form.append("document", new Blob([pdfBytes], { type: "application/pdf" }), "gst.pdf");

    const uploadRes = await fetch(`${baseUrl}/api/suppliers/${reviewSupplier.id}/documents`, {
      method: "POST",
      headers: adminHeaders,
      body: form,
    });
    assert.equal(uploadRes.status, 201);

    const evalDetail = await requestJson(baseUrl, `/api/suppliers/${reviewSupplier.id}/evaluation`, {
      headers: adminHeaders,
    });
    assert.equal(evalDetail.status, 200);
    assert.ok(evalDetail.body.extractions.some((e) => e.isExpired === true));

    const reEval = await requestJson(baseUrl, `/api/suppliers/${reviewSupplier.id}/re-evaluate`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ triggerType: "compliance_alert" }),
    });
    assert.equal(reEval.status, 200);
    assert.equal(reEval.body.evaluation.trigger_type, "compliance_alert");
  });

  await t.test("enforces security guardrails against policy tampering, invalid payloads, and legacy decision bypass", async () => {
    const list = await requestJson(baseUrl, "/api/suppliers/decisions", { headers: adminHeaders });
    const rejectedSupplier = list.body.find((s) => s.registrationNumber === "DEMO-SIM-REJ-002");
    assert.ok(rejectedSupplier);

    const mgrPolicyBypass = await requestJson(baseUrl, "/api/suppliers/evaluate", {
      method: "POST",
      headers: mgrHeaders,
      body: JSON.stringify({
        supplierId: rejectedSupplier.id,
        policy: { rejectOnVerifiedSanctions: false, approveMinScore: 10 },
      }),
    });
    assert.equal(mgrPolicyBypass.status, 403);

    const adminDisableCompliance = await requestJson(baseUrl, `/api/suppliers/${rejectedSupplier.id}/re-evaluate`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ policy: { rejectOnVerifiedSanctions: false } }),
    });
    assert.equal(adminDisableCompliance.status, 400);

    const badEvalId = await requestJson(baseUrl, "/api/suppliers/evaluate", {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ supplierId: { bad: true } }),
    });
    assert.equal(badEvalId.status, 400);

    const badReasonType = await requestJson(baseUrl, `/api/suppliers/${rejectedSupplier.id}/approve`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ reason: { bad: true } }),
    });
    assert.equal(badReasonType.status, 400);

    const badExtendedPatch = await requestJson(baseUrl, `/api/suppliers/${rejectedSupplier.id}`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ creditRating: "INVALID", certExpiryDate: "not-a-date" }),
    });
    assert.equal(badExtendedPatch.status, 400);

    const legacySanctionsBypass = await requestJson(baseUrl, "/api/suppliers", {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        name: "Sanctioned Flagged Co",
        registrationNumber: "GST-SANC-99",
        category: "Raw materials",
        gstSubmitted: true,
        licenceSubmitted: true,
        certificationsSubmitted: true,
        deliveryScore: 95,
        qualityComplaints: 0,
        financialStability: "Good",
        complianceStatus: "Compliant",
        sanctionsMatch: true,
      }),
    });
    assert.equal(legacySanctionsBypass.status, 201);

    const legacyApprove = await requestJson(baseUrl, `/api/suppliers/${legacySanctionsBypass.body.id}/decision`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ action: "Approved" }),
    });
    assert.equal(legacyApprove.status, 400);

    const badNotif = await requestJson(baseUrl, "/api/notifications/not-an-id/read", {
      method: "PATCH",
      headers: adminHeaders,
    });
    assert.equal(badNotif.status, 400);
  });
});
