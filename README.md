# Hyperglove MCP Client (`@hyperglove/mcp`)

[![mcptry](https://mcptry.com/badge/ai.hyperglove/mcp)](https://mcptry.com/servers/ai.hyperglove/mcp)

Zero-dependency MIT stdio-to-Streamable-HTTP MCP client bridge for [Hyperglove](https://hyperglove.ai/en/agents/) (`https://mcp.hyperglove.ai/mcp`).

Connects Claude Code, Cursor, Codex CLI, Windsurf, Cline, and any stdio MCP host to Hyperglove's remote MCP server for pre-merge GitHub PR verification verdicts, anti-tamper test checks, merge queue subscriptions, and public quickstart/benchmark tools.

- **Zero runtime dependencies** — uses Node.js >= 20 built-in `fetch` and `node:readline` only.
- **Unauthenticated discovery** — `initialize`, `tools/list` (13 tools), `get_agent_quickstart`, `get_certified_benchmarks`, `estimate_hyperglove_plan`, `get_pricing_and_terms`, and `request_access` work with no API key.
- **Optional organization auth** — set `HG_ORG_TOKEN` to authenticate org-scoped PR verdict, onboarding, billing, and telemetry tools via RFC 6750 `Authorization: Bearer`.
- **Official MCP Registry:** `ai.hyperglove/mcp`

## Explore & Evaluate Hyperglove

- **14-Day Free Org Evaluation (no credit card):** [Start an org evaluation](https://console.hyperglove.ai/login?intent=eval) — includes **14 days**, **500 standard compute minutes**, and **1 repository**, with a **hard pause at 100%** (no surprise overages; no permanent free tier).
- **Interactive Demo:** [Try the live Hyperglove interactive demo](https://hyperglove.ai/en/demo/)
- **Engineering Benchmarks & Case Studies:** [View certified benchmarks & methodology](https://hyperglove.ai/en/engineering/)
- **GitHub Action & Offline Verifier:** [hyperglove/hyperglove-action](https://github.com/hyperglove/hyperglove-action) — zero-dependency GitHub Action for PR verdict checks, sticky comments, and offline webhook/billing receipt verification.

## Glama MCP Connector

[![Hyperglove MCP connector](https://glama.ai/mcp/connectors/ai.hyperglove/mcp/badges/score.svg)](https://glama.ai/mcp/connectors/ai.hyperglove/mcp)

View the ownership-verified [Hyperglove MCP connector on Glama](https://glama.ai/mcp/connectors/ai.hyperglove/mcp) to browse all 13 tools, inspect the quality score, and test unauthenticated JSON-RPC requests online using Glama's MCP Inspector before installing.

## Quick Start

### Direct Streamable HTTP (no local bridge needed)

Clients with native Streamable HTTP MCP support can connect directly to:

```text
https://mcp.hyperglove.ai/mcp
```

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
        "get_pricing_and_terms"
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

## Available Tools (13)

| Tool | Auth | Description |
| :--- | :--- | :--- |
| `get_certified_benchmarks` | Public | Return official Hyperglove Verification Engine benchmarks (compact `summary` default or `full`). |
| `estimate_hyperglove_plan` | Public | Deterministically size monthly PR verification and workspace compute minutes and recommended plan. |
| `get_pricing_and_terms` | Public | Return official Model Y v2 pricing, evaluation terms, compute conversion, and plan catalog. |
| `request_access` | Public | Request Dedicated quotes, Design Partner invitations, Workspaces onboarding review, or enterprise invoicing. |
| `get_agent_quickstart` | Public | Return compact Day-1 agent playbook, client MCP config, GitHub App install URL, and `suggested_action.code` contract. |
| `get_onboarding_status` | Bearer token | Inspect organization onboarding status (`org_id`, `plan_id`, `entitlement_state`, GitHub App status, optional connect link). |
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
| `HG_ORG_TOKEN` | No | *(none)* | Optional Hyperglove organization Bearer token for authenticated tools. Omit to use public discovery/quickstart tools only. |
| `HG_MCP_URL` | No | `https://mcp.hyperglove.ai/mcp` | Override remote HTTPS MCP endpoint (`http://` is permitted only for `127.0.0.1` / `localhost` local testing). |
| `MCP_PROTOCOL_VERSION` | No | `2025-03-26` | Value sent in the `MCP-Protocol-Version` HTTP header. |
| `MCP_TIMEOUT_MS` | No | `30000` | Upstream HTTP request timeout in milliseconds (`50`–`300000`). |

## Security & Scope Notice

This MIT-licensed repository is strictly a **client-only stdio-to-Streamable-HTTP bridge** (`bin/hyperglove-mcp-stdio.mjs`, zero runtime dependencies). The hosted PR verification engine and organization APIs run remotely on `https://mcp.hyperglove.ai/mcp`.

Client-side transport safeguards enforced before any request is sent:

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
