# Hyperglove Verification Workflow for Claude Code

Add the snippet below to your project's `CLAUDE.md` to guide Claude Code when opening and iterating on pull requests with the `@hyperglove/mcp` server.

```markdown
## Pull Request Verification (Hyperglove MCP)

- Before pushing or marking a PR ready, call `get_onboarding_status` if repository setup has not yet been confirmed.
- After opening or updating a pull request, fetch its canonical `hyperglove.pr_feedback.v1` verdict using `get_pr_verdict` (or track multiple PRs with `subscribe_pr_verdicts` using the opaque `next_cursor` token).
- Route remediation strictly on `suggested_action.code` and `failed_tests` / `affected_files` from the returned verdict rather than scraping raw CI logs.
- Never weaken, skip, or delete failing assertions to pass a verification check; fix the underlying implementation defect and re-verify.
- If `HG_ORG_TOKEN` is not configured yet, call `get_agent_quickstart` with `agent_client: "claude_code"` for setup instructions (no token required).
```

## Quick Setup in Claude Code

Option A — Project-scoped `.mcp.json` (copy [`.mcp.json`](./.mcp.json) to your repository root):

```bash
export HG_ORG_TOKEN="<YOUR_HG_ORG_TOKEN>" # optional for public tools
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
