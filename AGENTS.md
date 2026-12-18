---
generated:
  by: "openai-codex/gpt-6.3-astra"
  at: "2026-12-17T20:44:49Z"
verified:
  - by: "human:ville.takanen"
    at: "2026-12-17T20:46:46Z"
---

# Void Drift

Voice-led space shooter inspired by Star Control 2: Super Melee and 1990s indie games. pnpm workspace consumed as source through Astro/Vite.

**NEVER**
- Edit this file without explicit human instruction.
- Load `first-mate` unless explicitly requested.
- Call Biome via `pnpm exec`; use `pnpm lint:fix` then `pnpm lint`.
- Loop over pixels per frame, default to per-object procedural polygon loops for complex fields, or do off-screen work in flight.
- Design, test or fix The Lab below 1280px.
- Promote study code without planning, spec, architectural review and explicit instruction.
- Change `CHALLENGE` or `firestore.rules` challenge names outside a production release.
- Gate, record or ask for proof of human playtesting (keep it outside the repo; separate evidence from interpretation).
- Write, amend, or use raw playwright for gating, testing or assessing a commit, push or release. Playwright, without Vite, is provided only as a development time tooling.

**ASK**
- Before adding a dependency or build tool.
- Before implementing or delegating a product change with a missing, unverified or stale governing spec (a human waiver unblocks the task without verifying the spec).
- Before adopting a study proposal: settle whether it is wanted and what scope it applies to, then write the decision into a spec first.

**ALWAYS**
- Print the exact diff when an agent edits this file.
- Apply the [seasonal ruleset freeze](docs/specs/game/survival/spec.md#constraints) only to ranked Survival (Playground Off). Other runs use current world rules; do not extend the freeze or reopen mode or Playground scope in studies or specs unless the work explicitly calls for an exception.
- Use `agentScope: "project"` when invoking repository agents in `.pi/agents/`.
- Flag spec changes made during implementation. Pending human re-verification blocks the commit, not ongoing work. A human may explicitly waive this gate for a commit and its push. A waiver does not verify the spec: leave `verified` unchanged and report which specs still need review. Automated checks still apply.
- Route new or substantive `docs/specs/` changes to `spec-writer` (report a blocker if unavailable, never downgrade); do formatting/link fixes directly and validate with `pnpm check:specs`.
- Update Zod schemas before changing data shapes or validation rules; parse external inputs.
- Use Svelte 5 Runes, native CSS, shared tokens, and the browser-composited render model in `docs/DESIGN.md` and `docs/specs/game/render/spec.md` (prepared surfaces, masks and Canvas compositing; authored raster for planet surfaces, or elsewhere only by explicit decision).
- Retain keyboard and iPad landscape touch controls connected to the game loop.
- Follow `docs/WRITING.md` for technical writing. Track planned work in [GitHub Issues](https://github.com/villetakanen/void-drift/issues).

## Factory

First mates and agents looking for subagents: prefer Assemble for a scoped build that needs implementation, review and integration. It runs subtasks sequentially, then critiques the combined result before human acceptance. For a single specialist task, use a project agent instead. If the user has not requested factory execution, propose Assemble before starting it.

Run `fab-run plan` from the checkout root to inspect the workflow, stages and assigned workers without starting a run. `fab-run list` shows past and current runs, not available capabilities.

When the user requests factory execution, run `fab-run run --task "<task>" --scope "<path>"` with the narrowest applicable checkout-relative scope. This starts the whole workflow, not an individual worker. Follow the rules above, never dispatch recursively from a factory worker, and leave human approval gates to the user.

## Context map

```yaml
docs/:
  ARCHITECTURE.md: Workspace structure, boundaries and dependency directions
  DESIGN.md: Design and branding principles
  WRITING.md: Technical writing and DRY rules
  development.md: Setup, shared preview, verification and release runbooks
  vision.md: Game vision
  plans/: Transient planning maps (check staleness)
  specs/: ASDLC living specs (folder nesting expresses parentage)
apps/web/: Astro app, FlightDeck, and The Lab (studies, reviews)
packages/:
  core/: Shared engine, physics, input, renderer, schemas
  design-system/: Shared UI, tokens, fonts, Canvas color roles
  design-system-docs/: Executable design-system docs and registry
  mode-a/: Game rules, ships, simulation, flight frame, Firebase client
```
