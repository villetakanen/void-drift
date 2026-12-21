---
trigger: always_on
description: Route Void Drift specialist agent delegations to the vd-agents MCP bridge for exact Gemini 4 model selection.
---

# Void Drift Specialist Agent Routing (Antigravity)

When delegating to any Void Drift specialist role (`architect`, `developer`, `docs-editor-neon` / `docs-editor`, `fix-assesor`, `git-keeper`, `reviewer`, `spec-reviewer`, `spec-writer`, `study-reviewer`, `ux-reviewer`) — including in `first-mate` mode or when routing `docs/specs/` edits to `spec-writer`:

- Prefer the **`vd-agents`** MCP server (`call_mcp_tool` with `ServerName: "vd-agents"`, `ToolName: "run_agent"`) instead of native `invoke_subagent`. It enforces the exact Gemini 4 model, mode, and sandbox settings from `.agents/agent-models.json`.
- Use `list_agents` on `vd-agents` if you need to check configured roles, aliases, or models.
- Pass the returned `conversation_id` as `resume_id` for follow-up turns with the same specialist (e.g., iterative `spec-writer` or `developer` rounds).
- Keep `allow_network` unset (`false`) by default; only set `allow_network: true` for an explicitly user-authorized `git-keeper` push.
- Fall back to native `invoke_subagent` only when you specifically need isolated workspaces (`share` / `branch`) or if `vd-agents` is unavailable.
