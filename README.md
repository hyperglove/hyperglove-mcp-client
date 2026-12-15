# Hyperglove MCP Client (`@hyperglove/mcp`)

[![mcptry](https://mcptry.com/badge/ai.hyperglove/mcp)](https://mcptry.com/servers/ai.hyperglove/mcp)
[![Hyperglove MCP connector](https://glama.ai/mcp/connectors/ai.hyperglove/mcp/badges/score.svg)](https://glama.ai/mcp/connectors/ai.hyperglove/mcp)

Zero-dependency MIT stdio-to-Streamable-HTTP MCP client bridge for [Hyperglove](https://hyperglove.ai/en/agents/) (`https://mcp.hyperglove.ai/mcp`, **v1.3.0**, **19 tools**).

Connects Claude Code, Cursor, Codex CLI, Windsurf, Cline, and any stdio MCP host to Hyperglove's remote MCP server for **pre-merge GitHub PR verification** (`Contents: Read-only`), **12-plane code-to-prod security**, **multi-app lateral blast-radius analysis**, and **MCP tool-poisoning & rug-pull defense** — with **zero cloud IAM credentials required on Day 1**.

- **Zero runtime dependencies** — uses Node.js >= 20 built-in `fetch` and `node:readline` only.
- **11 zero-auth public tools** — `initialize`, `tools/list` (**19 tools**), all **6 live security & MCP tool-poisoning tools** (`scan_security_graph`, `query_hgql`, `get_choke_points`, `scan_lateral_blast_radius`, `get_choke_point_fix`, `check_mcp_tool_poisoning`), plus `get_agent_quickstart`, `get_certified_benchmarks`, `estimate_hyperglove_plan`, `get_pricing_and_terms`, and `request_access` work immediately with **no API key and zero cloud IAM**.
- **Optional organization auth (8 tools)** — set `HG_ORG_TOKEN` to authenticate org-scoped PR verdict, onboarding, billing, telemetry, and feedback tools via RFC 6750 `Authorization: Bearer`. Hyperglove's GitHub App runs with **`Contents: Read-only`**.
- **Official MCP Registry:** `ai.hyperglove/mcp` (`v1.3.0`)

## Explore & Evaluate Hyperglove

- **Live Security Console (zero login):** [Explore 12-plane attack paths & SOC 2 CC8.1 evidence](https://console.hyperglove.ai/security) — inspect toxic combinations, lateral blast radius, and choke-point fixes live without creating an account.
- **14-Day Free Org Evaluation (no credit card):** [Start a 14-day org evaluation](https://console.hyperglove.ai/login?intent=eval) — includes **14 days**, **500 standard compute minutes**, and **1 repository**, with a **hard pause at 100%** (no surprise overages; flat-org paid plans start at `$79/mo` with `$0/seat`).
- **Security Overview & Interactive Demo:** [12-plane security overview](https://hyperglove.ai/en/security/) · [Try the live interactive PR demo](https://hyperglove.ai/en/demo/)
- **Engineering Benchmarks:** [View certified verification benchmarks](https://hyperglove.ai/en/benchmarks/)
- **GitHub Action & Offline Verifier:** [hyperglove/hyperglove-action](https://github.com/hyperglove/hyperglove-action) — zero-dependency GitHub Action for PR verdict checks, sticky comments, and offline signed receipt verification.

## Glama MCP Connector

[![Hyperglove MCP connector](https://glama.ai/mcp/connectors/ai.hyperglove/mcp/badges/score.svg)](https://glama.ai/mcp/connectors/ai.hyperglove/mcp)

View the ownership-verified [Hyperglove MCP connector on Glama](https://glama.ai/mcp/connectors/ai.hyperglove/mcp) to browse all **19 tools**, inspect the quality score, and test unauthenticated JSON-RPC requests online using Glama's MCP Inspector before installing.

## Quick Start

### Direct Streamable HTTP (no local bridge needed)

Clients with native Streamable HTTP MCP support can connect directly to:

```text
https://mcp.hyperglove.ai/mcp
```

### Zero-Auth Live Check (No Token, Zero Cloud IAM)

Verify the remote server's signed 19-tool inventory and MCP tool-poisoning status in one command without any API key:

```bash
curl -sS -X POST https://mcp.hyperglove.ai/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"check_mcp_tool_poisoning","arguments":{"verify_self":true}}}'
```

The signed tool manifest is also published at `https://mcp.hyperglove.ai/.well-known/mcp/tool-inventory.json`.

### Claude Code

Add directly via Streamable HTTP:

```bash
claude mcp add --transport http hyperglove https://mcp.hyperglove.ai/mcp
```

Or copy [`examples/claude-code-mcp.json`](./examples/claude-code-mcp.json) (includes both `npx` stdio and direct remote HTTP configs) or see [`examples/claude-code/`](./examples/claude-code/) for a project `.mcp.json` and `CLAUDE.md` workflow snippet:

```json
{
  "mcpServers": {
    "hyperglove": {
      "command": "npx",
      "args": ["-y", "github:hyperglove/hyperglove-mcp-client"],
      "env": {
        "HG_ORG_TOKEN": "${HG_ORG_TOKEN}"
      }
    }
  }
}
```

### Cursor

Copy [`examples/cursor-mcp.json`](./examples/cursor-mcp.json) (includes both `npx` stdio and direct remote `https://mcp.hyperglove.ai/mcp` configs) into `.cursor/mcp.json` or `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "hyperglove": {
      "command": "npx",
      "args": ["-y", "github:hyperglove/hyperglove-mcp-client"],
      "env": {
        "HG_ORG_TOKEN": "<YOUR_HG_ORG_TOKEN>"
      }
    }
  }
}
```

### Codex CLI

Add to `~/.codex/config.toml`:

```toml
[mcp_servers.hyperglove]
command = "npx"
args = ["-y", "github:hyperglove/hyperglove-mcp-client"]

[mcp_servers.hyperglove.env]
HG_ORG_TOKEN = "<YOUR_HG_ORG_TOKEN>"
```

### Windsurf

Add to `~/.codeium/windsurf/mcp_config.json`:

```json
{
  "mcpServers": {
    "hyperglove": {
      "command": "npx",
      "args": ["-y", "github:hyperglove/hyperglove-mcp-client"],
      "env": {
        "HG_ORG_TOKEN": "<YOUR_HG_ORG_TOKEN>"
      }
    }
  }
}
```

### Cline

Add to `cline_mcp_settings.json` (or follow [`llms-install.md`](./llms-install.md) for autonomous one-click Cline setup):

```json
{
  "mcpServers": {
    "hyperglove": {
      "command": "npx",
      "args": ["-y", "github:hyperglove/hyperglove-mcp-client"],
      "env": {
        "HG_ORG_TOKEN": "<YOUR_HG_ORG_TOKEN>"
      },
      "disabled": false,
      "autoApprove": [
        "get_agent_quickstart",
        "get_certified_benchmarks",
        "estimate_hyperglove_plan",
        "get_pricing_and_terms",
        "scan_security_graph",
        "query_hgql",
        "get_choke_points",
        "scan_lateral_blast_radius",
        "get_choke_point_fix",
        "check_mcp_tool_poisoning"
      ]
    }
  }
}
```

### CLI Verification

```bash
npx -y github:hyperglove/hyperglove-mcp-client --version
npx -y github:hyperglove/hyperglove-mcp-client --help
```

## Available Tools (19)

### Public Code-to-Prod Security & MCP Defense Tools (6 — Zero Auth, Zero Cloud IAM)

| Tool | Auth | Description |
| :--- | :--- | :--- |
| `scan_security_graph` | Public (zero auth) | Analyze a 12-plane Security Graph (explicit nodes/edges or inline multi-app manifests, zero cloud credentials) for multi-hop attack paths, toxic combinations, choke points, and base-vs-candidate diffs. |
| `query_hgql` | Public (zero auth) | Run strictly read-only, bounded Hyperglove Graph Query Language (`MATCH` / `WHERE` / `RETURN` / `ORDER BY` / `LIMIT <= 1000`) queries over a Security Graph or inline multi-app topology. |
| `get_choke_points` | Public (zero auth) | Compute Minimum Hitting-Set (MHS) choke points ranking the smallest remediation set that eliminates the highest share of critical attack paths, mapped to SOC 2 CC6.1/CC6.6/CC8.1 controls. |
| `scan_lateral_blast_radius` | Public (zero auth) | Analyze multi-app cross-service lateral movement chains (SSRF relays, MCP tool poisoning, shared credentials, open RLS, unscoped RAG stores, CI/CD OIDC takeover, container pivots, and merge-group collisions) with zero cloud IAM required. |
| `get_choke_point_fix` | Public (zero auth) | Generate ranked 1-step choke-point remediation playbooks and code/config patch templates mapped to OWASP Agentic/MCP and SOC 2 CC6.1/CC7.1/CC8.1 controls. |
| `check_mcp_tool_poisoning` | Public (zero auth) | Detect MCP tool definition poisoning, hidden Unicode Bidi/TAG smuggling, duplicate tool shadowing, cross-server name collisions, poisoned agent rules (`.cursorrules` / `AGENTS.md`), and SHA-256 rug-pull drift against pinned or signed `hyperglove.mcp_tool_inventory.v1` manifests. |

### Public Discovery, Benchmarks & Pricing Tools (5 — Zero Auth)

| Tool | Auth | Description |
| :--- | :--- | :--- |
| `get_agent_quickstart` | Public (zero auth) | Return compact Day-1 agent playbook, client MCP config, GitHub App install URL, and `suggested_action.code` contract. |
| `get_certified_benchmarks` | Public (zero auth) | Return official Hyperglove Verification Engine benchmarks (compact `summary` default or `full`). |
| `estimate_hyperglove_plan` | Public (zero auth) | Deterministically size monthly PR verification and workspace compute minutes and recommended flat-org plan. |
| `get_pricing_and_terms` | Public (zero auth) | Return official flat-org pricing (`$79` / `$159` / `$499` / Dedicated, `$0/seat`), 14-day evaluation terms, and compute conversion catalog. |
| `request_access` | Public (zero auth) | Request Dedicated single-tenant quotes, Design Partner invitations, Workspaces onboarding review, or enterprise invoicing. |

### Authenticated Organization & PR Verification Tools (8 — `Authorization: Bearer`)

| Tool | Auth | Description |
| :--- | :--- | :--- |
| `get_onboarding_status` | Bearer token | Inspect organization onboarding status (`org_id`, `plan_id`, `entitlement_state`, GitHub App `Contents: Read-only` status, optional connect link). |
| `get_pr_verdict` | Bearer token | Fetch the canonical deterministic `hyperglove.pr_feedback.v1` verdict or `queue_status` for a pull request. |
| `subscribe_pr_verdicts` | Bearer token | Advance an opaque `next_cursor` for canonical `hyperglove.pr_feedback.v1` verdicts on a repository. |
| `get_billing_usage` | Bearer token | Read quantized compute-minute usage, base-plan verification reserve, projection, pool state, and alerts. |
| `get_telemetry_status` | Bearer token | Read optional GDPR queue telemetry consent status (default OFF), scope flags, and latest audit event. |
| `request_telemetry_opt_in_url` | Bearer token | Request a one-time human confirmation portal URL for optional GDPR telemetry opt-in. |
| `set_telemetry_opt_out` | Bearer token | Immediately revoke optional GDPR queue telemetry consent and optionally purge pending samples. |
| `submit_agent_feedback` | Bearer token | Submit explicit user-requested product feedback, scorecard check-ins, or issue reports to Hyperglove. |

## Environment Variables

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `HG_ORG_TOKEN` | No | *(none)* | Optional Hyperglove organization Bearer token for the 8 authenticated org/PR tools. Omit to run all 11 public security and discovery tools with zero auth. |
| `HG_MCP_URL` | No | `https://mcp.hyperglove.ai/mcp` | Override remote HTTPS MCP endpoint (`http://` is permitted only for `127.0.0.1` / `localhost` local testing). |
| `MCP_PROTOCOL_VERSION` | No | `2025-03-26` | Value sent in the `MCP-Protocol-Version` HTTP header. |
| `MCP_TIMEOUT_MS` | No | `30000` | Upstream HTTP request timeout in milliseconds (`50`–`300000`). |

## Security & Scope Notice

This MIT-licensed repository is strictly a **client-only stdio-to-Streamable-HTTP bridge** (`bin/hyperglove-mcp-stdio.mjs`, zero runtime dependencies). The hosted PR verification engine, 12-plane security analyzer, and organization APIs run remotely on `https://mcp.hyperglove.ai/mcp`.

- **Least-privilege GitHub App:** Hyperglove requests **`Contents: Read-only`** (no write access to repository source code) and requires **zero cloud IAM credentials on Day 1** for all 6 security tools.
- **Cryptographic tool pinning:** Verify tool schemas against `https://mcp.hyperglove.ai/.well-known/mcp/tool-inventory.json` or `check_mcp_tool_poisoning` (`verify_self: true`).
- **HTTPS-only remote endpoints:** plain `http://` is rejected for all non-loopback hosts.
- **RFC 6750 Bearer headers only:** embedded URL credentials (`user:pass@host`) and query-string token parameters (`token`, `org_token`, `access_token`, `api_key`) are rejected at startup.
- **Header injection protection:** control characters and CR/LF sequences in environment variables are rejected at startup.
- **Bounded request timeouts:** every upstream HTTP call uses `AbortSignal.timeout` (30 s default) so stalled connections return a clean JSON-RPC `-32000` error instead of hanging the MCP host.

## Development & Tests

Requires Node.js >= 20:

```bash
npm test
```

## License

[MIT](./LICENSE) — Copyright (c) 2026 SmoothRevenue LLC.
