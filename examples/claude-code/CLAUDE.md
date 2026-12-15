# Hyperglove PR Verification & Security Workflow for Claude Code

Add the snippet below to your project's `CLAUDE.md` to guide Claude Code when verifying pull requests and running zero-auth 12-plane security / MCP tool-poisoning checks with the `@hyperglove/mcp` server (**19 tools**).

```markdown
## Pull Request Verification & Pre-Merge Security (Hyperglove MCP)

- For zero-auth security checks (no token or cloud IAM required):
  - Call `check_mcp_tool_poisoning` when adding or updating MCP server configs, `.cursorrules`, or `AGENTS.md` files.
  - Call `scan_security_graph`, `scan_lateral_blast_radius`, `get_choke_points`, or `get_choke_point_fix` (and `query_hgql` for read-only graph inspection) before merging multi-service, auth, or infra changes.
- Before pushing or marking a PR ready, call `get_onboarding_status` if repository setup (`Contents: Read-only` GitHub App) has not yet been confirmed.
- After opening or updating a pull request, fetch its canonical `hyperglove.pr_feedback.v1` verdict using `get_pr_verdict` (or track multiple PRs with `subscribe_pr_verdicts` using the opaque `next_cursor` token).
- Route remediation strictly on `suggested_action.code` and `failed_tests` / `affected_files` from the returned verdict rather than scraping raw CI logs.
- Never weaken, skip, or delete failing assertions to pass a verification check; fix the underlying implementation defect and re-verify.
- If `HG_ORG_TOKEN` is not configured yet, call `get_agent_quickstart` with `agent_client: "claude_code"` for setup instructions, explore `https://console.hyperglove.ai/security` with zero login, or start a 14-day / 500-min / 1-repo no-card evaluation at `https://console.hyperglove.ai/login?intent=eval`.
```

## Quick Setup in Claude Code

Option A — Project-scoped `.mcp.json` (copy [`.mcp.json`](./.mcp.json) to your repository root):

```bash
export HG_ORG_TOKEN="<YOUR_HG_ORG_TOKEN>" # optional — 11 public security & discovery tools work without a token
claude
```

Option B — Direct Streamable HTTP transport (no local bridge required):

```bash
claude mcp add --transport http hyperglove https://mcp.hyperglove.ai/mcp
```

With org token header:

```bash
claude mcp add --transport http hyperglove https://mcp.hyperglove.ai/mcp \
  --header "Authorization: Bearer ${HG_ORG_TOKEN}"
```
