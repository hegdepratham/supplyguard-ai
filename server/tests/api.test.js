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
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const proc = spawn(process.execPath, ["server/index.js"], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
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

  await t.test("dashboard returns seeded baseline metrics", async () => {
    const { status, body } = await requestJson(baseUrl, "/api/dashboard", { headers: authHeaders });
    assert.equal(status, 200);
    assert.equal(body.total, 5);
    assert.equal(body.highRisk, 3);
  });

  await t.test("validates POST/PATCH payloads and rejects malformed input", async () => {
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

    const badJsonRes = await fetch(`${baseUrl}/api/suppliers`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: "{invalid json",
    });
    assert.equal(badJsonRes.status, 400);
  });

  await t.test("blocks approving High-risk suppliers and records valid decisions", async () => {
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

    const history = await requestJson(baseUrl, `/api/suppliers/${highRiskSupplier.body.id}/decisions`, {
      headers: authHeaders,
    });
    assert.equal(history.status, 200);
    assert.equal(history.body.length, 1);
    assert.equal(history.body[0].action, "Approved");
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
});
