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
- When intended product behaviour remains unclear after consulting the request, governing specs and recorded decisions. Ask about the unresolved behaviour.
- Before adopting a study proposal: settle whether it is wanted and what scope it applies to, then write the decision into a spec first.

**ALWAYS**
- Print the exact diff when an agent edits this file.
- Apply the [seasonal ruleset freeze](docs/specs/game/survival/spec.md#constraints) only to ranked Survival (Playground Off). Other runs use current world rules; do not extend the freeze or reopen mode or Playground scope in studies or specs unless the work explicitly calls for an exception.
- Use `agentScope: "project"` when invoking repository agents in `.pi/agents/`.
- Start or delegate product implementation only when human-verified specs cover the agreed behaviour. If a spec is missing, stale or incomplete, prepare and review the changes, present them for human verification and wait before implementing. Never solicit a waiver.
- Use the local `spec-writer` agent for new or substantive `docs/specs/` changes and a separate `spec-reviewer` agent for independent review. Fix formatting and links directly. Run `pnpm check:specs`.
- If an amendment becomes necessary during work that began under verified specs, flag it and continue within the agreed scope. Obtain human verification before committing. Include the spec changes in the same commit as the implementation. New scope requires verified coverage before implementation starts.
- Explicitly requested experiments, proofs of concept, exploratory testing and studies may proceed without a governing spec. Keep experimental decisions within the experiment. Apply the normal product development rules before adoption.
- Update Zod schemas before changing data shapes or validation rules; parse external inputs.
- Use Svelte 5 Runes, native CSS, shared tokens, and the browser-composited render model in `docs/DESIGN.md` and `docs/specs/game/render/spec.md` (prepared surfaces, masks and Canvas compositing; authored raster for planet surfaces, or elsewhere only by explicit decision).
- Retain keyboard and iPad landscape touch controls connected to the game loop.
- Follow `docs/WRITING.md` for technical writing. Track planned work in [GitHub Issues](https://github.com/villetakanen/void-drift/issues).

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
