# Installing Hyperglove MCP (`@hyperglove/mcp` v1.3.0) in Cline

Follow these exact steps to install and verify the Hyperglove MCP server (**19 tools**) in Cline.

## Prerequisites

- Node.js `>= 20.0.0` (`node --version`)
- Internet access to `https://mcp.hyperglove.ai/mcp` and `https://github.com/hyperglove/hyperglove-mcp-client`
- **No API key and zero cloud IAM credentials are required for initial installation and verification.** All **11 public tools** work unauthenticated, including all **6 live security & MCP defense tools** (`scan_security_graph`, `query_hgql`, `get_choke_points`, `scan_lateral_blast_radius`, `get_choke_point_fix`, `check_mcp_tool_poisoning`) plus `get_agent_quickstart`, `get_certified_benchmarks`, `estimate_hyperglove_plan`, `get_pricing_and_terms`, and `request_access`.
- Interactive zero-login Security Console: `https://console.hyperglove.ai/security`

## Step 1: Ask the User About Optional Organization Auth

Ask the user:

> Do you have a Hyperglove organization API token (`HG_ORG_TOKEN`) for the 8 authenticated GitHub PR verdict and org tools (`get_pr_verdict`, `subscribe_pr_verdicts`, `get_onboarding_status`, `get_billing_usage`)? You can leave it blank to immediately use all 11 zero-auth security and discovery tools, explore `https://console.hyperglove.ai/security` with no login, or start a 14-day / 500-min / 1-repo no-card org evaluation (`Contents: Read-only` GitHub App) later at `https://console.hyperglove.ai/login?intent=eval`.

- If the user provides a token, store it in the `env.HG_ORG_TOKEN` field below.
- If the user does not have a token yet, omit the `env` block (or leave `HG_ORG_TOKEN` unset).

## Step 2: Update `cline_mcp_settings.json`

Add the `hyperglove` entry to Cline's MCP settings file (`cline_mcp_settings.json`):

### Without a token (11 zero-auth security & discovery tools)

```json
{
  "mcpServers": {
    "hyperglove": {
      "command": "npx",
      "args": ["-y", "github:hyperglove/hyperglove-mcp-client"],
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

### With an optional organization token (all 19 tools)

```json
{
  "mcpServers": {
    "hyperglove": {
      "command": "npx",
      "args": ["-y", "github:hyperglove/hyperglove-mcp-client"],
      "env": {
        "HG_ORG_TOKEN": "<USER_PROVIDED_HG_ORG_TOKEN>"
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

## Step 3: Verify the Installation

1. Confirm Cline connects to the `hyperglove` server and lists **19 tools** (6 zero-auth security tools, 5 zero-auth discovery/pricing tools, and 8 Bearer-authenticated org/PR tools).
2. Run a zero-auth security self-check: call `check_mcp_tool_poisoning` with `{ "verify_self": true }` and confirm `verdict: "PASS"` with `tool_count: 19` and `poisoning_detected: false` (no API key or cloud IAM needed).
3. Call `get_agent_quickstart` with `{ "agent_client": "generic", "detail": "compact" }` and confirm a valid JSON response is returned.
4. If `HG_ORG_TOKEN` was configured, optionally call `get_onboarding_status` with `{ "include_connect_url": false }` to verify organization authentication.

## Troubleshooting

- **`npx` fails or Node version too old:** Verify `node --version` is `v20.0.0` or newer.
- **Invalid config error on stderr:** Ensure `HG_ORG_TOKEN` contains no newlines or control characters, and if `HG_MCP_URL` is set, ensure it uses `https://` with no embedded credentials or query-string tokens.
- **Direct HTTP fallback:** If the client supports Streamable HTTP natively, connect directly to `https://mcp.hyperglove.ai/mcp`.
- **Signed tool inventory:** Inspect `https://mcp.hyperglove.ai/.well-known/mcp/tool-inventory.json` to pin SHA-256 tool hashes.
