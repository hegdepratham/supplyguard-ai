import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

/** Reserve an ephemeral free TCP port for the isolated test server. */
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
      // Server not listening yet.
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

test("SupplyGuard HTTP + SQLite integration workflow", async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "supplyguard-api-test-"));
  const dbPath = path.join(tempDir, "test.db");
  const uploadsDir = path.join(tempDir, "uploads");
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const proc = spawn(process.execPath, ["server/index.js"], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      UPLOADS_DIR: uploadsDir,
      JWT_SECRET: "integration-test-secret",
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

  await t.test("rejects unauthenticated protected requests", async () => {
    const { status } = await requestJson(baseUrl, "/api/suppliers");
    assert.equal(status, 401);
  });

  const adminLogin = await requestJson(baseUrl, "/api/login", {
    method: "POST",
    body: JSON.stringify({ email: "  ADMIN@supplyguard.demo ", password: "demo1234" }),
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.body.user.role, "admin");
  const authHeaders = { Authorization: `Bearer ${adminLogin.body.token}` };

  await t.test("dashboard returns seeded baseline metrics and seeded approvals have audit history", async () => {
    const { status, body } = await requestJson(baseUrl, "/api/dashboard", { headers: authHeaders });
    assert.equal(status, 200);
    assert.equal(body.total, 5);
    assert.equal(body.highRisk, 3);

    const seededHistory = await requestJson(baseUrl, "/api/suppliers/1/decisions", { headers: authHeaders });
    assert.equal(seededHistory.status, 200);
    assert.equal(seededHistory.body.length, 1);
    assert.equal(seededHistory.body[0].action, "Approved");
  });

  await t.test("validates POST/PATCH payloads, strict booleans, and rejects malformed types", async () => {
    const blankName = await requestJson(baseUrl, "/api/suppliers", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ name: "   ", registrationNumber: "REG-1", category: "Other" }),
    });
    assert.equal(blankName.status, 400);

    const badDelivery = await requestJson(baseUrl, "/api/suppliers", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ name: "Co", registrationNumber: "REG-1", category: "Other", deliveryScore: 150 }),
    });
    assert.equal(badDelivery.status, 400);

    const stringFalseDocs = await requestJson(baseUrl, "/api/suppliers", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        name: "String False Flags Co",
        registrationNumber: "REG-STR-0",
        category: "Other",
        gstSubmitted: "false",
        licenceSubmitted: "0",
        certificationsSubmitted: "true",
        deliveryScore: 95,
        qualityComplaints: 0,
        financialStability: "Good",
        complianceStatus: "Compliant",
      }),
    });
    assert.equal(stringFalseDocs.status, 201);
    assert.equal(stringFalseDocs.body.gstSubmitted, false);
    assert.equal(stringFalseDocs.body.licenceSubmitted, false);
    assert.equal(stringFalseDocs.body.certificationsSubmitted, true);
    assert.equal(stringFalseDocs.body.risk, "High");

    const invalidBooleanFlag = await requestJson(baseUrl, `/api/suppliers/${stringFalseDocs.body.id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ gstSubmitted: "maybe" }),
    });
    assert.equal(invalidBooleanFlag.status, 400);

    const invalidTypes = await requestJson(baseUrl, `/api/suppliers/${stringFalseDocs.body.id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ deliveryScore: "   ", contactName: { nested: true } }),
    });
    assert.equal(invalidTypes.status, 400);

    const badJsonRes = await fetch(`${baseUrl}/api/suppliers`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: "{invalid json",
    });
    assert.equal(badJsonRes.status, 400);
  });

  await t.test("blocks High-risk approval and revokes Approved status if PATCH makes risk High", async () => {
    const highRiskSupplier = await requestJson(baseUrl, "/api/suppliers", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        name: "Missing Doc Supplier",
        registrationNumber: "GST-HIGH-1",
        category: "Raw materials",
        gstSubmitted: false,
        licenceSubmitted: true,
        certificationsSubmitted: true,
        deliveryScore: 98,
        qualityComplaints: 0,
        financialStability: "Good",
        complianceStatus: "Compliant",
      }),
    });
    assert.equal(highRiskSupplier.status, 201);
    assert.equal(highRiskSupplier.body.risk, "High");

    const blocked = await requestJson(baseUrl, `/api/suppliers/${highRiskSupplier.body.id}/decision`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "Approved" }),
    });
    assert.equal(blocked.status, 400);

    const patched = await requestJson(baseUrl, `/api/suppliers/${highRiskSupplier.body.id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ gstSubmitted: true, deliveryScore: "92" }),
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.risk, "Low");

    const approved = await requestJson(baseUrl, `/api/suppliers/${highRiskSupplier.body.id}/decision`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "Approved", note: "All docs verified in test" }),
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.status, "Approved");

    const revoked = await requestJson(baseUrl, `/api/suppliers/${highRiskSupplier.body.id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ gstSubmitted: "false" }),
    });
    assert.equal(revoked.status, 200);
    assert.equal(revoked.body.risk, "High");
    assert.equal(revoked.body.status, "Pending");

    const history = await requestJson(baseUrl, `/api/suppliers/${highRiskSupplier.body.id}/decisions`, {
      headers: authHeaders,
    });
    assert.equal(history.status, 200);
    assert.equal(history.body.length, 2);
    assert.equal(history.body[0].action, "Pending");
    assert.equal(history.body[1].action, "Approved");
  });

  await t.test("returns grounded AI fallback explanation and 404 on unknown supplier", async () => {
    const ai = await requestJson(baseUrl, "/api/suppliers/3/ai-explanation", {
      method: "POST",
      headers: authHeaders,
    });
    assert.equal(ai.status, 200);
    assert.equal(ai.body.source, "rules-fallback");
    assert.ok(Array.isArray(ai.body.keyFactors) && ai.body.keyFactors.length === 7);

    const missing = await requestJson(baseUrl, "/api/suppliers/9999/ai-explanation", {
      method: "POST",
      headers: authHeaders,
    });
    assert.equal(missing.status, 404);
  });

  await t.test("handles login types, manager role, search filters, and remaining decision actions", async () => {
    const nonStringLogin = await requestJson(baseUrl, "/api/login", {
      method: "POST",
      body: JSON.stringify({ email: "admin@supplyguard.demo", password: 123 }),
    });
    assert.equal(nonStringLogin.status, 401);

    const mgrLogin = await requestJson(baseUrl, "/api/login", {
      method: "POST",
      body: JSON.stringify({ email: "manager@supplyguard.demo", password: "demo1234" }),
    });
    assert.equal(mgrLogin.status, 200);
    assert.equal(mgrLogin.body.user.role, "manager");
    const mgrHeaders = { Authorization: `Bearer ${mgrLogin.body.token}` };

    const me = await requestJson(baseUrl, "/api/me", { headers: mgrHeaders });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, "manager@supplyguard.demo");

    const filtered = await requestJson(
      baseUrl,
      "/api/suppliers?q=Orion&risk=High&status=Pending&category=Raw%20materials",
      { headers: mgrHeaders }
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.length, 1);
    assert.equal(filtered.body[0].name, "Orion Metals");

    const missingSupplier = await requestJson(baseUrl, "/api/suppliers/9999", { headers: mgrHeaders });
    assert.equal(missingSupplier.status, 404);

    const badNote = await requestJson(baseUrl, "/api/suppliers/3/decision", {
      method: "POST",
      headers: mgrHeaders,
      body: JSON.stringify({ action: "Documents requested", note: { bad: true } }),
    });
    assert.equal(badNote.status, 400);

    const reqDocs = await requestJson(baseUrl, "/api/suppliers/3/decision", {
      method: "POST",
      headers: mgrHeaders,
      body: JSON.stringify({ action: "Documents requested", note: "Please upload GST and licence" }),
    });
    assert.equal(reqDocs.status, 200);
    assert.equal(reqDocs.body.status, "Documents requested");

    const rejected = await requestJson(baseUrl, "/api/suppliers/3/decision", {
      method: "POST",
      headers: mgrHeaders,
      body: JSON.stringify({ action: "Rejected", note: "Compliance unresolved" }),
    });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.status, "Rejected");

    const unknownApi = await requestJson(baseUrl, "/api/does-not-exist", { headers: mgrHeaders });
    assert.equal(unknownApi.status, 404);
  });

  await t.test("approves Medium-risk suppliers, rejects decimal complaints, and keeps failed decisions unchanged", async () => {
    const decimalComplaints = await requestJson(baseUrl, "/api/suppliers", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        name: "Decimal Complaints Co",
        registrationNumber: "REG-DEC-1",
        category: "Other",
        qualityComplaints: 1.5,
      }),
    });
    assert.equal(decimalComplaints.status, 400);

    // 2 complaints (16) + 80% delivery (8) + Moderate (8) + Under review (5) = 37 => Medium risk
    const mediumSupplier = await requestJson(baseUrl, "/api/suppliers", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        name: "Medium Risk Co",
        registrationNumber: "GST-MED-1",
        category: "Fasteners",
        gstSubmitted: true,
        licenceSubmitted: true,
        certificationsSubmitted: true,
        deliveryScore: 80,
        qualityComplaints: 2,
        financialStability: "Moderate",
        complianceStatus: "Under review",
      }),
    });
    assert.equal(mediumSupplier.status, 201);
    assert.equal(mediumSupplier.body.score, 37);
    assert.equal(mediumSupplier.body.risk, "Medium");

    const mediumApproved = await requestJson(baseUrl, `/api/suppliers/${mediumSupplier.body.id}/decision`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "Approved", note: "Approved after clarification" }),
    });
    assert.equal(mediumApproved.status, 200);
    assert.equal(mediumApproved.body.status, "Approved");

    const invalidNoteAfter = await requestJson(baseUrl, `/api/suppliers/${mediumSupplier.body.id}/decision`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "Rejected", note: { bad: true } }),
    });
    assert.equal(invalidNoteAfter.status, 400);

    const unchanged = await requestJson(baseUrl, `/api/suppliers/${mediumSupplier.body.id}`, {
      headers: authHeaders,
    });
    assert.equal(unchanged.status, 200);
    assert.equal(unchanged.body.status, "Approved");

    const history = await requestJson(baseUrl, `/api/suppliers/${mediumSupplier.body.id}/decisions`, {
      headers: authHeaders,
    });
    assert.equal(history.status, 200);
    assert.equal(history.body.length, 1);
    assert.equal(history.body[0].note, "Approved after clarification");
  });

  await t.test("supports safe M4 document upload, duplicate guard, replace, download, and status update", async () => {
    const missingSupplierDocs = await requestJson(baseUrl, "/api/suppliers/9999/documents", { headers: authHeaders });
    assert.equal(missingSupplierDocs.status, 404);

    const initialDocs = await requestJson(baseUrl, "/api/suppliers/1/documents", { headers: authHeaders });
    assert.equal(initialDocs.status, 200);
    assert.equal(initialDocs.body.length, 3);
    assert.ok(initialDocs.body.every((d) => d.status === "Missing"));

    const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
    const uploadForm = new FormData();
    uploadForm.append("docType", "gst_certificate");
    uploadForm.append("document", new Blob([pdfBytes], { type: "application/pdf" }), "gst-2026.pdf");

    const uploadedRes = await fetch(`${baseUrl}/api/suppliers/1/documents`, {
      method: "POST",
      headers: authHeaders,
      body: uploadForm,
    });
    assert.equal(uploadedRes.status, 201);
    const uploaded = await uploadedRes.json();
    assert.equal(uploaded.status, "Uploaded");
    assert.equal(uploaded.docType, "gst_certificate");
    assert.equal(uploaded.storedFilename, undefined);

    const dupForm = new FormData();
    dupForm.append("docType", "gst_certificate");
    dupForm.append("document", new Blob([pdfBytes], { type: "application/pdf" }), "gst-2026.pdf");
    const dupRes = await fetch(`${baseUrl}/api/suppliers/1/documents`, {
      method: "POST",
      headers: authHeaders,
      body: dupForm,
    });
    assert.equal(dupRes.status, 409);

    const badForm = new FormData();
    badForm.append("docType", "business_licence");
    badForm.append("document", new Blob([Buffer.from("MZ-fake-exe")], { type: "application/octet-stream" }), "bad.exe");
    const badRes = await fetch(`${baseUrl}/api/suppliers/1/documents`, {
      method: "POST",
      headers: authHeaders,
      body: badForm,
    });
    assert.equal(badRes.status, 400);

    const replaceForm = new FormData();
    replaceForm.append("docType", "gst_certificate");
    replaceForm.append("replace", "true");
    replaceForm.append("document", new Blob([pdfBytes], { type: "application/pdf" }), "gst-updated.pdf");
    const replaceRes = await fetch(`${baseUrl}/api/suppliers/1/documents`, {
      method: "POST",
      headers: authHeaders,
      body: replaceForm,
    });
    assert.equal(replaceRes.status, 201);
    const replacedDoc = await replaceRes.json();
    assert.equal(replacedDoc.replaced, true);
    assert.equal(replacedDoc.status, "Uploaded");

    const dlRes = await fetch(`${baseUrl}/api/suppliers/1/documents/${replacedDoc.id}/download`, {
      headers: authHeaders,
    });
    assert.equal(dlRes.status, 200);
    const dlBuf = Buffer.from(await dlRes.arrayBuffer());
    assert.equal(dlBuf.toString("utf8"), pdfBytes.toString("utf8"));

    const verifyRes = await requestJson(baseUrl, `/api/suppliers/1/documents/${replacedDoc.id}/status`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status: "Verified" }),
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.status, "Verified");
  });
});
