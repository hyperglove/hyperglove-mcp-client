#!/usr/bin/env node
// SPDX-License-Identifier: MIT
/**
 * Stdio bridge for `@hyperglove/mcp` (`npx -y @hyperglove/mcp`).
 * Forwards newline-delimited JSON-RPC 2.0 messages to the remote Streamable
 * HTTP MCP endpoint `https://mcp.hyperglove.ai/mcp` with zero dependencies.
 *
 * Authentication strictly follows RFC 6750 (`Authorization: Bearer <token>`
 * HTTP header only). Supported env vars: `HG_ORG_TOKEN` / `HYPERGLOVE_ORG_TOKEN`,
 * `HG_MCP_URL` / `HYPERGLOVE_MCP_URL`, `MCP_PROTOCOL_VERSION`, `MCP_TIMEOUT_MS`.
 */
import readline from "node:readline";

const PKG_VERSION = "1.2.1";
const DEFAULT_ENDPOINT = "https://mcp.hyperglove.ai/mcp";
const DEFAULT_PROTOCOL = "2025-03-26";
const DEFAULT_TIMEOUT_MS = 30_000;
const CTRL_OR_CRLF_RE = /[\r\n\x00-\x1f\x7f]/;
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost"]);
const FORBIDDEN_QUERY_TOKEN_KEYS = new Set(["token", "org_token", "access_token", "api_key"]);

const cliArgs = process.argv.slice(2);
if (cliArgs.includes("--version") || cliArgs.includes("-v")) {
  process.stdout.write(`@hyperglove/mcp ${PKG_VERSION}\n`);
  process.exit(0);
}
if (cliArgs.includes("--help") || cliArgs.includes("-h")) {
  process.stdout.write(
    `@hyperglove/mcp ${PKG_VERSION} — MIT stdio-to-Streamable-HTTP MCP client bridge\n` +
      `Usage: hyperglove-mcp [--version | --help]\n` +
      `Endpoint: ${DEFAULT_ENDPOINT} (override via HG_MCP_URL / HYPERGLOVE_MCP_URL)\n` +
      `Auth: optional Bearer token via HG_ORG_TOKEN / HYPERGLOVE_ORG_TOKEN\n` +
      `Options: MCP_PROTOCOL_VERSION (default ${DEFAULT_PROTOCOL}), MCP_TIMEOUT_MS (default ${DEFAULT_TIMEOUT_MS})\n` +
      `Docs: https://hyperglove.ai/en/agents/\n`
  );
  process.exit(0);
}

function failConfig(message) {
  process.stderr.write(`hyperglove-mcp: ${message}\n`);
  process.exit(1);
}

function readTokenEnv(primaryName, aliasName) {
  const candidates = [
    [primaryName, process.env[primaryName]],
    [aliasName, process.env[aliasName]],
  ];
  let selected = null;
  for (const [name, raw] of candidates) {
    if (typeof raw !== "string" || raw.length === 0) continue;
    if (CTRL_OR_CRLF_RE.test(raw)) {
      failConfig(`invalid ${name} (control characters or CRLF forbidden)`);
    }
    const trimmed = raw.trim();
    if (trimmed.length > 0 && selected === null) {
      selected = trimmed;
    }
  }
  return selected;
}

function readEndpointEnv(primaryName, aliasName) {
  const candidates = [
    [primaryName, process.env[primaryName]],
    [aliasName, process.env[aliasName]],
  ];
  let selected = null;
  for (const [name, raw] of candidates) {
    if (typeof raw !== "string" || raw.length === 0) continue;
    if (CTRL_OR_CRLF_RE.test(raw)) {
      failConfig(`invalid ${name} (control characters or CRLF forbidden)`);
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) continue;
    let parsedUrl;
    try {
      parsedUrl = new URL(trimmed);
    } catch {
      failConfig(`invalid ${name} (must be a valid https URL)`);
    }
    const isHttps = parsedUrl.protocol === "https:";
    const isLocalHttp = parsedUrl.protocol === "http:" && LOOPBACK_HOSTS.has(parsedUrl.hostname);
    if (!isHttps && !isLocalHttp) {
      failConfig(`invalid ${name} (only https is allowed; http is restricted to localhost/127.0.0.1)`);
    }
    if (parsedUrl.username || parsedUrl.password) {
      failConfig(`invalid ${name} (embedded URL credentials forbidden; use Bearer token env var)`);
    }
    for (const key of parsedUrl.searchParams.keys()) {
      if (FORBIDDEN_QUERY_TOKEN_KEYS.has(key.toLowerCase())) {
        failConfig(`invalid ${name} (query-string auth parameters forbidden; use Bearer token env var)`);
      }
    }
    if (selected === null) {
      selected = parsedUrl.toString();
    }
  }
  return selected ?? DEFAULT_ENDPOINT;
}

function readProtocolEnv(name) {
  const raw = process.env[name];
  if (typeof raw !== "string" || raw.length === 0) return DEFAULT_PROTOCOL;
  if (CTRL_OR_CRLF_RE.test(raw)) {
    failConfig(`invalid ${name} (control characters or CRLF forbidden)`);
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_PROTOCOL;
}

function readTimeoutEnv(name) {
  const raw = process.env[name];
  if (typeof raw !== "string" || raw.trim().length === 0) return DEFAULT_TIMEOUT_MS;
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed < 50 || parsed > 300_000) {
    failConfig(`invalid ${name} (must be an integer between 50 and 300000 ms)`);
  }
  return parsed;
}

const ENDPOINT = readEndpointEnv("HYPERGLOVE_MCP_URL", "HG_MCP_URL");
const PROTOCOL = readProtocolEnv("MCP_PROTOCOL_VERSION");
const TIMEOUT_MS = readTimeoutEnv("MCP_TIMEOUT_MS");
const TOKEN = readTokenEnv("HYPERGLOVE_ORG_TOKEN", "HG_ORG_TOKEN");
const AUTH_HEADER = TOKEN ? `Bearer ${TOKEN}` : null;

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
let queue = Promise.resolve();

async function processLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"
    );
    return;
  }

  const isPlainObj = parsed !== null && typeof parsed === "object" && !Array.isArray(parsed);
  const isNotification = isPlainObj && parsed.id === undefined;
  const rpcId = isPlainObj && parsed.id !== undefined ? parsed.id : null;

  try {
    const reqHeaders = {
      "content-type": "application/json",
      accept: "application/json",
      "mcp-protocol-version": PROTOCOL,
      "user-agent": `@hyperglove/mcp/${PKG_VERSION}`,
    };
    if (AUTH_HEADER) {
      reqHeaders.authorization = AUTH_HEADER;
    }
    const resp = await fetch(ENDPOINT, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify(parsed),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (isNotification || resp.status === 202 || resp.status === 204) return;
    const text = await resp.text();
    let upstreamJson = null;
    try {
      upstreamJson = JSON.parse(text);
    } catch {
      upstreamJson = null;
    }
    const isValidJsonRpc =
      upstreamJson !== null &&
      typeof upstreamJson === "object" &&
      !Array.isArray(upstreamJson) &&
      upstreamJson.jsonrpc === "2.0" &&
      (Object.prototype.hasOwnProperty.call(upstreamJson, "result") ||
        Object.prototype.hasOwnProperty.call(upstreamJson, "error"));
    if (isValidJsonRpc) {
      process.stdout.write(JSON.stringify(upstreamJson) + "\n");
      return;
    }
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: rpcId,
        error: { code: -32000, message: `Upstream HTTP ${resp.status}` },
      }) + "\n"
    );
  } catch (err) {
    if (!isNotification) {
      const errMsg =
        err && typeof err.message === "string" ? err.message.replace(/[\r\n]+/g, " ").trim() : "network failure";
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: rpcId,
          error: { code: -32000, message: `Upstream error: ${errMsg}` },
        }) + "\n"
      );
    }
  }
}

rl.on("line", (line) => {
  queue = queue.then(() => processLine(line)).catch(() => {});
});
