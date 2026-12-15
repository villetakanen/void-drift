---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T11:59:17Z"
verified: []
---

# Lab workbench

## Blueprint

### Context

The [Lab](../spec.md) workbench gives developers a consistent place to inspect
and adjust game assets outside normal play. Each tool has its own address and
uses shared game drawing and simulation where applicable.

### Architecture

- The Lab index at `/lab` and the shared navigation use the registry in
  `apps/web/src/data/lab-pages.ts`. The registry includes
  [Gravity tuning](../gravity-tuning/spec.md) alongside tools hosted by Astro
  pages under `apps/web/src/pages/lab/`. Entity pages such as `/lab/entities/star`
  live under `entities/`.
- The Tray and Lab index group tools for authoring design drafts under
  **Design tools**, separate from **Tools** for inspection, measurement and
  experimentation. [Mount Planner](../mount-planner/spec.md) is a Design tool.
- `apps/web/src/layouts/LabLayout.astro` places the full-width page header above
  the [Tray](../../design-system/tray/spec.md), main stage, and optional
  inspector. The Tray, stage and inspector scroll independently. Wide tools can
  omit the inspector rail. Interactive tools hydrate their controls and previews
  on the client.
- [Ship Tuning](../motion-instrument/spec.md) compares fitted motion under
  controlled burns.

### Constraints

- The workbench shares production drawing functions rather than duplicating them.
- Tools use the game systems they need directly, outside the player-facing shell.

## Contract

### Definition of Done

- Visiting `/lab` loads the Lab index with links to the registered tools.

### Regression guardrails

- Inspector updates stay local and do not reload the page.
- Workbench tools and their interactive code remain separate from the game entry point.

### Scenarios

```gherkin
Scenario: Find Mount planner in the Lab
  Given I open the Lab index
  Then Mount planner appears under Design tools in the index and the Tray
  And it does not appear under Tools

Scenario: Inspect an asset outside the game
  Given a Lab asset tool with an interactive inspector
  When I change an exposed parameter
  Then the preview updates without reloading the page or starting a game
```
