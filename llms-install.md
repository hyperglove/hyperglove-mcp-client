# Installing Hyperglove MCP (`@hyperglove/mcp`) in Cline

Follow these exact steps to install and verify the Hyperglove MCP server in Cline.

## Prerequisites

- Node.js `>= 20.0.0` (`node --version`)
- Internet access to `https://mcp.hyperglove.ai/mcp` and `https://registry.npmjs.org`
- **No API key is required for initial installation and verification.** Public tools (`get_agent_quickstart`, `get_certified_benchmarks`, `estimate_hyperglove_plan`, `get_pricing_and_terms`, `request_access`) work unauthenticated.

## Step 1: Ask the User About Optional Organization Auth

Ask the user:

> Do you have a Hyperglove organization API token (`HG_ORG_TOKEN`) for authenticated PR verdict tools (`get_pr_verdict`, `subscribe_pr_verdicts`, `get_onboarding_status`)? You can leave it blank to start with the public tools and add a token later from `https://console.hyperglove.ai/login?intent=eval`.

- If the user provides a token, store it in the `env.HG_ORG_TOKEN` field below.
- If the user does not have a token yet, omit the `env` block (or leave `HG_ORG_TOKEN` unset).

## Step 2: Update `cline_mcp_settings.json`

Add the `hyperglove` entry to Cline's MCP settings file (`cline_mcp_settings.json`):

### Without a token (public tools & discovery)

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
        "get_pricing_and_terms"
      ]
    }
  }
}
```

### With an optional organization token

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
        "get_pricing_and_terms"
      ]
    }
  }
}
```

## Step 3: Verify the Installation

1. Confirm Cline connects to the `hyperglove` server and lists **13 tools**.
2. Call `get_agent_quickstart` with `{ "agent_client": "generic", "detail": "compact" }` and confirm a valid JSON response is returned.
3. If `HG_ORG_TOKEN` was configured, optionally call `get_onboarding_status` with `{ "include_connect_url": false }` to verify organization authentication.

## Troubleshooting

- **`npx` fails or Node version too old:** Verify `node --version` is `v20.0.0` or newer.
- **Invalid config error on stderr:** Ensure `HG_ORG_TOKEN` contains no newlines or control characters, and if `HG_MCP_URL` is set, ensure it uses `https://` with no embedded credentials or query-string tokens.
- **Direct HTTP fallback:** If the client supports Streamable HTTP natively, connect directly to `https://mcp.hyperglove.ai/mcp`.
