// SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const BIN_PATH = path.resolve(ROOT_DIR, "bin/hyperglove-mcp-stdio.mjs");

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
  assert.equal(res.stdout.trim(), "@hyperglove/mcp 1.3.0");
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
    assert.equal(mock.requests[0].headers["user-agent"], "@hyperglove/mcp/1.3.0");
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

test("short CLI flags -v and -h print version/usage and exit 0", async () => {
  const ver = await runCli({ args: ["-v"] });
  assert.equal(ver.code, 0);
  assert.equal(ver.stdout.trim(), "@hyperglove/mcp 1.3.0");
  assert.equal(ver.stderr, "");

  const help = await runCli({ args: ["-h"] });
  assert.equal(help.code, 0);
  assert.match(help.stdout, /Usage: hyperglove-mcp/);
  assert.equal(help.stderr, "");
});

test("HYPERGLOVE_* env vars take precedence over HG_* aliases and MCP_PROTOCOL_VERSION overrides header", async () => {
  const mockPrimary = await startMockServer((req, res, body) => {
    const rpc = JSON.parse(body);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result: { server: "primary" } }));
  });
  const mockFallback = await startMockServer((req, res, body) => {
    const rpc = JSON.parse(body);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result: { server: "fallback" } }));
  });

  try {
    const primaryToken = "primary-precedence-token";
    const fallbackToken = "fallback-ignored-token";
    const res = await runCli({
      env: {
        HYPERGLOVE_MCP_URL: mockPrimary.url,
        HG_MCP_URL: mockFallback.url,
        HYPERGLOVE_ORG_TOKEN: primaryToken,
        HG_ORG_TOKEN: fallbackToken,
        MCP_PROTOCOL_VERSION: "2025-06-18",
      },
      stdinLines: ["", "   ", JSON.stringify({ jsonrpc: "2.0", id: 11, method: "ping" })],
    });
    assert.equal(res.code, 0);
    assert.equal(res.stderr, "");
    const out = JSON.parse(res.stdout.trim());
    assert.equal(out.id, 11);
    assert.equal(out.result.server, "primary");

    assert.equal(mockPrimary.requests.length, 1);
    assert.equal(mockFallback.requests.length, 0);
    assert.equal(mockPrimary.requests[0].headers.authorization, ["Bearer", primaryToken].join(" "));
    assert.equal(mockPrimary.requests[0].headers["mcp-protocol-version"], "2025-06-18");
  } finally {
    await mockPrimary.close();
    await mockFallback.close();
  }
});

test("invalid MCP_TIMEOUT_MS and CRLF MCP_PROTOCOL_VERSION fail closed with exit 1", async () => {
  for (const badTimeout of ["0", "49", "300001", "100.5", "not-a-number"]) {
    const res = await runCli({ env: { MCP_TIMEOUT_MS: badTimeout } });
    assert.equal(res.code, 1, `expected exit 1 for MCP_TIMEOUT_MS=${badTimeout}`);
    assert.match(res.stderr, /must be an integer between 50 and 300000 ms/);
  }

  const badProto = await runCli({ env: { MCP_PROTOCOL_VERSION: "2025-03-26\r\nX-Inject: 1" } });
  assert.equal(badProto.code, 1);
  assert.match(badProto.stderr, /control characters or CRLF forbidden/);
});

test("upstream non-JSON-RPC 200 payload and unreachable endpoint return -32000 errors cleanly", async () => {
  const mock = await startMockServer((req, res) => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ hello: "not-jsonrpc" }));
  });
  let deadUrl;
  try {
    const nonRpc = await runCli({
      env: { HG_MCP_URL: mock.url },
      stdinLines: [JSON.stringify({ jsonrpc: "2.0", id: 5, method: "ping" })],
    });
    assert.equal(nonRpc.code, 0);
    const parsed = JSON.parse(nonRpc.stdout.trim());
    assert.equal(parsed.id, 5);
    assert.equal(parsed.error.code, -32000);
    assert.equal(parsed.error.message, "Upstream HTTP 200");
    deadUrl = mock.url;
  } finally {
    await mock.close();
  }

  // After closing the mock server, requests to the closed loopback port fail gracefully.
  const connErr = await runCli({
    env: { HG_MCP_URL: deadUrl, MCP_TIMEOUT_MS: "1000" },
    stdinLines: [JSON.stringify({ jsonrpc: "2.0", id: 6, method: "ping" })],
  });
  assert.equal(connErr.code, 0);
  const parsedErr = JSON.parse(connErr.stdout.trim());
  assert.equal(parsedErr.id, 6);
  assert.equal(parsedErr.error.code, -32000);
  assert.match(parsedErr.error.message, /^Upstream error:/);
});

test("example MCP JSON configs are valid and reference npx client and remote endpoint", () => {
  const configChecks = [
    { rel: "examples/claude-code-mcp.json", expectRemote: true },
    { rel: "examples/cursor-mcp.json", expectRemote: true },
    { rel: "examples/claude-code/.mcp.json", expectRemote: false },
  ];
  const orgTokenRe = new RegExp("\\b" + "hg" + "_org_[A-Za-z0-9_-]{4,}");

  for (const { rel, expectRemote } of configChecks) {
    const raw = fs.readFileSync(path.join(ROOT_DIR, rel), "utf8");
    const parsed = JSON.parse(raw);
    assert.ok(parsed && typeof parsed === "object", `${rel}: root must be object`);
    const servers = parsed.mcpServers;
    assert.ok(servers && typeof servers === "object", `${rel}: missing mcpServers`);

    const stdioCfg = servers.hyperglove;
    assert.equal(stdioCfg.command, "npx", `${rel}: stdio command must be npx`);
    assert.deepEqual(
      stdioCfg.args,
      ["-y", "github:hyperglove/hyperglove-mcp-client"],
      `${rel}: stdio args must invoke github:hyperglove/hyperglove-mcp-client`
    );

    if (expectRemote) {
      const remoteCfg = servers["hyperglove-remote"];
      assert.ok(remoteCfg, `${rel}: missing hyperglove-remote entry`);
      assert.equal(remoteCfg.url, "https://mcp.hyperglove.ai/mcp");
    }

    assert.doesNotMatch(raw, orgTokenRe);
  }
});

test("README.md, llms-install.md, and package.json stay synced with all 19 v1.3.0 tools and security links", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8"));
  assert.equal(pkg.version, "1.3.0");
  assert.equal(pkg.license, "MIT");

  const readme = fs.readFileSync(path.join(ROOT_DIR, "README.md"), "utf8");
  const llmsInstall = fs.readFileSync(path.join(ROOT_DIR, "llms-install.md"), "utf8");

  const expected19Tools = [
    "scan_security_graph",
    "query_hgql",
    "get_choke_points",
    "scan_lateral_blast_radius",
    "get_choke_point_fix",
    "check_mcp_tool_poisoning",
    "get_agent_quickstart",
    "get_certified_benchmarks",
    "estimate_hyperglove_plan",
    "get_pricing_and_terms",
    "request_access",
    "get_onboarding_status",
    "get_pr_verdict",
    "subscribe_pr_verdicts",
    "get_billing_usage",
    "get_telemetry_status",
    "request_telemetry_opt_in_url",
    "set_telemetry_opt_out",
    "submit_agent_feedback",
  ];
  assert.equal(expected19Tools.length, 19);

  for (const toolName of expected19Tools) {
    assert.ok(readme.includes(`\`${toolName}\``), `README.md missing tool: ${toolName}`);
  }

  for (const securityTool of expected19Tools.slice(0, 6)) {
    assert.ok(llmsInstall.includes(securityTool), `llms-install.md missing security tool: ${securityTool}`);
  }

  for (const doc of [
    ["README.md", readme],
    ["llms-install.md", llmsInstall],
  ]) {
    const [name, text] = doc;
    assert.ok(text.includes("19 tools") || text.includes("19 Tools") || text.includes("(19)"), `${name}: must document 19 tools`);
    assert.doesNotMatch(text, /\b13 tools\b|\(13\)/i, `${name}: stale 13-tool reference found`);
    assert.ok(text.includes("https://console.hyperglove.ai/security"), `${name}: missing live Security Console link`);
    assert.ok(text.includes("https://console.hyperglove.ai/login?intent=eval"), `${name}: missing 14-day eval link`);
  }
});
