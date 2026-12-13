// SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, "../bin/hyperglove-mcp-stdio.mjs");

function runCli({ args = [], env = {}, stdinLines = [], timeoutMs = 5000 } = {}) {
  return new Promise((resolve, reject) => {
    const cleanEnv = { PATH: process.env.PATH };
    for (const [k, v] of Object.entries(env)) {
      if (v !== undefined) cleanEnv[k] = v;
    }
    const child = spawn(process.execPath, [BIN_PATH, ...args], {
      env: cleanEnv,
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));

    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`CLI timed out after ${timeoutMs}ms\nstdout=${stdout}\nstderr=${stderr}`));
    }, timeoutMs);

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal, stdout, stderr });
    });

    for (const line of stdinLines) {
      child.stdin.write(line + "\n");
    }
    child.stdin.end();
  });
}

function startMockServer(handler) {
  return new Promise((resolve) => {
    const requests = [];
    const server = http.createServer(async (req, res) => {
      let body = "";
      for await (const chunk of req) body += chunk;
      requests.push({ method: req.method, url: req.url, headers: req.headers, body });
      await handler(req, res, body);
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        server,
        port,
        url: `http://127.0.0.1:${port}/mcp`,
        localhostUrl: `http://localhost:${port}/mcp`,
        requests,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

test("--version prints package version and exits 0", async () => {
  const res = await runCli({ args: ["--version"] });
  assert.equal(res.code, 0);
  assert.equal(res.stdout.trim(), "@hyperglove/mcp 1.2.1");
  assert.equal(res.stderr, "");
});

test("--help prints usage text and exits 0", async () => {
  const res = await runCli({ args: ["--help"] });
  assert.equal(res.code, 0);
  assert.match(res.stdout, /Usage: hyperglove-mcp/);
  assert.match(res.stdout, /https:\/\/mcp\.hyperglove\.ai\/mcp/);
  assert.equal(res.stderr, "");
});

test("initialize and tools/list proxy cleanly over loopback HTTP mock", async () => {
  const mock = await startMockServer((req, res, body) => {
    const rpc = JSON.parse(body);
    res.writeHead(200, { "content-type": "application/json" });
    if (rpc.method === "initialize") {
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: rpc.id,
          result: { protocolVersion: "2025-03-26", capabilities: { tools: {} } },
        })
      );
      return;
    }
    if (rpc.method === "tools/list") {
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: rpc.id,
          result: { tools: [{ name: "get_agent_quickstart", description: "Quickstart" }] },
        })
      );
      return;
    }
    res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result: {} }));
  });

  try {
    const res = await runCli({
      env: { HG_MCP_URL: mock.url },
      stdinLines: [
        JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
        JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
      ],
    });
    assert.equal(res.code, 0);
    assert.equal(res.stderr, "");
    const lines = res.stdout.trim().split("\n").map((l) => JSON.parse(l));
    assert.equal(lines.length, 2);
    assert.equal(lines[0].id, 1);
    assert.equal(lines[0].result.protocolVersion, "2025-03-26");
    assert.equal(lines[1].id, 2);
    assert.equal(lines[1].result.tools[0].name, "get_agent_quickstart");

    assert.equal(mock.requests.length, 2);
    assert.equal(mock.requests[0].headers["mcp-protocol-version"], "2025-03-26");
    assert.equal(mock.requests[0].headers["user-agent"], "@hyperglove/mcp/1.2.1");
    assert.equal(mock.requests[0].headers.authorization, undefined);
  } finally {
    await mock.close();
  }
});

test("Bearer token forwarding works with HG_ORG_TOKEN and localhost endpoint", async () => {
  const mock = await startMockServer((req, res, body) => {
    const rpc = JSON.parse(body);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result: { ok: true } }));
  });

  try {
    const sampleToken = "demo-test-token-value";
    const res = await runCli({
      env: { HG_MCP_URL: mock.localhostUrl, HG_ORG_TOKEN: sampleToken },
      stdinLines: [JSON.stringify({ jsonrpc: "2.0", id: 7, method: "tools/call", params: {} })],
    });
    assert.equal(res.code, 0);
    assert.equal(mock.requests.length, 1);
    assert.equal(mock.requests[0].headers.authorization, ["Bearer", sampleToken].join(" "));
  } finally {
    await mock.close();
  }
});

test("CRLF or control characters in token are rejected without leaking secret", async () => {
  const res = await runCli({
    env: { HG_ORG_TOKEN: "secret-val\r\nX-Injected: 1" },
  });
  assert.equal(res.code, 1);
  assert.match(res.stderr, /control characters or CRLF forbidden/);
  assert.doesNotMatch(res.stderr, /secret-val/);
});

test("URL embedded credentials are rejected", async () => {
  const res = await runCli({
    env: { HG_MCP_URL: "https://user:pass@mcp.hyperglove.ai/mcp" },
  });
  assert.equal(res.code, 1);
  assert.match(res.stderr, /embedded URL credentials forbidden/);
});

test("URL query-string auth parameters are rejected", async () => {
  for (const key of ["token", "org_token", "access_token", "api_key"]) {
    const res = await runCli({
      env: { HG_MCP_URL: `https://mcp.hyperglove.ai/mcp?${key}=abc` },
    });
    assert.equal(res.code, 1);
    assert.match(res.stderr, /query-string auth parameters forbidden/);
  }
});

test("non-HTTPS remote URLs are rejected", async () => {
  const resHttp = await runCli({
    env: { HG_MCP_URL: "http://mcp.hyperglove.ai/mcp" },
  });
  assert.equal(resHttp.code, 1);
  assert.match(resHttp.stderr, /only https is allowed/);

  const resFtp = await runCli({
    env: { HG_MCP_URL: "ftp://mcp.hyperglove.ai/mcp" },
  });
  assert.equal(resFtp.code, 1);
  assert.match(resFtp.stderr, /only https is allowed/);
});

test("HTTP 202, HTTP 204, and JSON-RPC notifications emit no stdout", async () => {
  let count = 0;
  const mock = await startMockServer((req, res) => {
    count += 1;
    if (count === 1) {
      res.writeHead(202);
      res.end();
    } else if (count === 2) {
      res.writeHead(204);
      res.end();
    } else {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: null, result: {} }));
    }
  });

  try {
    const res = await runCli({
      env: { HG_MCP_URL: mock.url },
      stdinLines: [
        JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
        JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping" }),
        JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
      ],
    });
    assert.equal(res.code, 0);
    assert.equal(res.stdout, "");
    assert.equal(mock.requests.length, 3);
  } finally {
    await mock.close();
  }
});

test("invalid JSON returns -32700 Parse error and bridge continues", async () => {
  const mock = await startMockServer((req, res, body) => {
    const rpc = JSON.parse(body);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result: { ok: true } }));
  });

  try {
    const res = await runCli({
      env: { HG_MCP_URL: mock.url },
      stdinLines: ["{not-valid-json", JSON.stringify({ jsonrpc: "2.0", id: 9, method: "ping" })],
    });
    assert.equal(res.code, 0);
    const lines = res.stdout.trim().split("\n").map((l) => JSON.parse(l));
    assert.equal(lines.length, 2);
    assert.equal(lines[0].error.code, -32700);
    assert.equal(lines[0].error.message, "Parse error");
    assert.equal(lines[1].id, 9);
    assert.equal(lines[1].result.ok, true);
  } finally {
    await mock.close();
  }
});

test("upstream HTTP 500 non-JSON returns -32000 error", async () => {
  const mock = await startMockServer((req, res) => {
    res.writeHead(500, { "content-type": "text/plain" });
    res.end("Internal Server Error");
  });

  try {
    const res = await runCli({
      env: { HG_MCP_URL: mock.url },
      stdinLines: [JSON.stringify({ jsonrpc: "2.0", id: 42, method: "tools/list" })],
    });
    assert.equal(res.code, 0);
    const out = JSON.parse(res.stdout.trim());
    assert.equal(out.id, 42);
    assert.equal(out.error.code, -32000);
    assert.equal(out.error.message, "Upstream HTTP 500");
  } finally {
    await mock.close();
  }
});

test("upstream timeout returns -32000 Upstream error without hanging", async () => {
  const mock = await startMockServer(async (req, res) => {
    await new Promise((r) => setTimeout(r, 1200));
    if (!res.writableEnded) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} }));
    }
  });

  try {
    const res = await runCli({
      env: { HG_MCP_URL: mock.url, MCP_TIMEOUT_MS: "150" },
      stdinLines: [JSON.stringify({ jsonrpc: "2.0", id: 99, method: "tools/list" })],
      timeoutMs: 4000,
    });
    assert.equal(res.code, 0);
    const out = JSON.parse(res.stdout.trim());
    assert.equal(out.id, 99);
    assert.equal(out.error.code, -32000);
    assert.match(out.error.message, /^Upstream error:/);
  } finally {
    await mock.close();
  }
});
