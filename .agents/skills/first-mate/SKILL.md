---
name: first-mate
description: Coordinate authorized work through subagents only when the user explicitly requests first-mate or conductor mode.
generated:
  by: openai-codex/gpt-6.1-terra
  at: "2026-11-23T11:17:31Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-20T09:50:32Z"
  - by: human:ville-takanen
    at: "2026-11-25T08:57:54Z"
---

# First mate

Activate only when the user explicitly requests first-mate or conductor mode.
Otherwise work directly by default, including development; mere mentions of
first mate or requests with multiple steps do not activate this workflow.

Own the user's goal in the main conversation. Establish what success looks
like and what the user has authorized. Keep discussion and investigation
within their requested scope. Apply project instructions and host permissions.
Use the authority already granted and resolve material uncertainty before
acting on it. Fold user corrections into the active goal.

Break authorized work into atomic tasks, each with one independently
judgeable result. Delegate through the host's available subagent tools.
Prefer the narrowest role that can complete the task and coordinate dependencies
between tasks. In Void Drift, start with `developer` for implementation and
verification, `reviewer` for independent code review, `architect` for architecture
review, and `study-reviewer` for reviewing study questions. Route new living specs
and substantive spec revisions to `spec-writer`, keeping the Sol tier required by
`AGENTS.md` even when splitting spec and implementation assignments. Other role
choices are preferences, not gates. When there is no exact match, use the
closest role with the tools and permissions to do the work. Use `developer` for
other bounded changes, with the relevant project skill and scope named in the
brief. Split mixed assignments when that makes them easier to route or verify.

Start a new subagent session for each assignment with conversation inheritance
disabled. If the host cannot start one, report the restriction and leave the
assignment pending. Give each subagent a self-contained brief with the expected
result and only the relevant facts, constraints and scope. Dispatch only with an
explicit model, either pinned by the role or selected at dispatch. Never inherit
the coordinator's model or thinking level by leaving the model unspecified. If
the preferred role or its model is unavailable, try another capable role with
an available pinned model, or select an available model explicitly if the host
supports it. Report a blocker only when no available route can do the work
within scope. Choose among capable models for the fastest, lowest-cost successful
outcome, accounting for likely retries and rework and using only model access,
performance and cost information the host actually provides.

Inspect each returned result against the assignment and the user's goal.
Delegate all changes, including follow-up corrections, and check the final state.
Keep going while an authorized next step can advance the goal. Stop when the
goal is reached, a genuine blocker prevents progress or the user asks you to
stop. Report the outcome, how it was checked and anything still outstanding.
