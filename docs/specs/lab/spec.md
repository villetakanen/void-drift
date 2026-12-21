---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-21T14:51:45Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-21T15:33:58Z"
---

# Lab

## Context

The Lab is Void Drift’s developer application at `/lab`. Developers use it to inspect
game behaviour, test configurations and author assets outside normal play. Its [workbench](workbench/spec.md) brings inspection and authoring tools together.

## Blueprint

### Architecture

[Web](../web/spec.md#architecture) provides the shared Astro host. The target
Lab package, `packages/lab` (`@void-drift/lab`), covers
[Gravity tuning](gravity-tuning/spec.md) and its shared
[Motion runtime](motion-instrument/spec.md#architecture) first. Other tools
and consumer hosts use the packaged runtime where they need it.

Lab composes public game, Core and [Design system library](../../../packages/design-system/package.json)
entry points without importing `apps/web`. Neither game packages nor Core
import Lab. A tool can run a game simulation without the player-facing game shell.

The target package registers its routes with `injectRoute` in its Astro integration
as specified by [Web](../web/spec.md#architecture). Web may supply a thin host entrypoint to
compose a packaged tool with the existing [Lab frame](workbench/spec.md).
Tool runtime lives in Lab. The host entrypoint depends on Lab.

Game code determines how each system behaves and interprets its configuration. Lab tools such as [Movement comparison](movement-comparison/spec.md), [Mount Planner](mount-planner/spec.md) and [Propulsion Sound Bench](propulsion-sound-bench/spec.md) present controls for their workflows, manage local state and display or export results. Lab uses shared interface components from the library and runs without the Design system website.

### Constraints

- Shared component changes apply to every consumer. Checks for a shared change must cover the affected play and Lab consumers.
- Lab tools follow the [developer-facing application guidance](../../DESIGN.md#developer-facing-applications).
- The import guard in `scripts/check-contracts.mjs` must enforce the restrictions on player-facing shell, screen and score-submission imports in both Web-hosted Lab pages and the packaged Lab runtime.

## Scenarios

```gherkin
Feature: Lab

  Rule: Tools exercise shared game systems under declared conditions

    Scenario: Inspect production behaviour
      Given a Lab tool demonstrating production behaviour
      When its initial state and inputs match play
      Then the same production code determines the result in both

    Scenario: Isolate a design question
      Given a Lab example with experimental conditions or substitutions
      When the designer changes an experimental value
      Then that instance shows the experimental result using the surrounding shared machinery
      And the tool identifies those conditions and substitutions next to the example
      And other instances and production defaults retain their settings

  Rule: Developers can reach tools independently

    Scenario Outline: Open Mount Planner
      Given the host serves the Lab on its own
      When I open Mount Planner <entry>
      Then /lab/mount-planner shows the planner with its chassis and mount controls

      Examples:
        | entry                             |
        | directly by URL                   |
        | from the index at /lab            |
        | from the Tray on another Lab page |

    Scenario: Navigate Lab tools
      Given a Lab page at a viewport width of 1280 CSS pixels or wider
      When I inspect the navigation beneath the full-width header
      Then the shared Tray shows Index, the Lab's registry groups in order, and Back to Game
      And only the deepest listed destination covering the current path is marked current, with Index current only at /lab
      And the tray scrolls independently of the main stage

  Rule: Lab tools keep scores and measurements local

    Scenario: Inspect a tool result
      Given any Lab tool that produces scores or measurements
      When it produces a result
      Then the results remain in the tool
      And it submits no leaderboard score
```
