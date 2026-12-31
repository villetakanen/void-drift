---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T12:04:57Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-11-24"

---

# Lab

## Blueprint

### Context

The Lab is a place to inspect, exercise, configure and author Void Drift's game
systems during development. It provides tools for working with the game outside
normal play.
[Movement comparison](movement-comparison/spec.md) compares how ships, drones and derelicts move.
[Mount Planner](mount-planner/spec.md) drafts ship mount layouts for handoff to a coding agent.
[Ship Sound Bench](ship-sound-bench/spec.md) compares machinery and hull mixes in flight.
[Propulsion Sound Bench](propulsion-sound-bench/spec.md) auditions and tunes propulsion sounds.

The Lab hosts game features; those features remain owned by the game.
[Studies](../studies/spec.md) and the
[Design system](../design-system/spec.md) are separate development spaces.

### Architecture

The Gravity-first extraction into `packages/lab` (`@void-drift/lab`) covers
[Gravity tuning](gravity-tuning/spec.md) and the shared
[Motion runtime](motion-instrument/spec.md#architecture) it needs. Other tool
and consumer hosts stay in place and use the packaged runtime where they need
it. [Web](../web/spec.md#architecture) defines the broader target for packaged
developer applications.

Lab composes public game, Core and [Design system](../design-system/spec.md)
entry points without importing `apps/web`. Neither game packages nor Core
import Lab. A tool can run a game simulation without the player-facing game shell.

Lab registers its packaged routes with `injectRoute` in its Astro integration
as specified by [Web](../web/spec.md#architecture). Web may supply a thin host entrypoint to
compose a packaged tool with the existing [Lab frame](workbench/spec.md).
The entrypoint contains no tool runtime; the dependency points from Web to Lab.

The game owns the behaviour of the systems a tool hosts. The Lab owns the tool's
workflow, interface and local state. Shared interface components come from the
Design system.

### Constraints

- Lab interaction serves game development, including testing, inspection,
  configuration exploration and authoring. Encounters
  and simulated flights remain tools, separate from player-facing game modes.
- Scores and measurements in tools remain local; leaderboard submission belongs
  to play.
- Lab tools follow the [developer-facing application guidance](../../DESIGN.md#developer-facing-applications).

## Contract

### Definition of Done

- Production examples use the shared implementation of the behaviour they show.
- Experimental conditions and substitutions are identified with their example.
- Each developer tool owns its workflow, controls, outputs and local state in
  its tool contract.
- Shared changes are governed by their feature contracts and checked in affected
  production and Lab consumers.

### Regression guardrails

- Lab pages compose shared systems directly. The existing import guard in
  `scripts/check-contracts.mjs` must enforce its restrictions on player-facing
  shell, screen and score-submission imports in Lab package runtime as well as
  in the remaining Web Lab hosts.
- Local experiment settings remain local to their configured instance.
- Game features retain their game owners when hosted by a Lab tool.
- Shared routes, navigation and components preserve the three tools’ peer ownership.

### Scenarios

```gherkin
Scenario: Inspect production behaviour
  Given a Lab tool presenting a production scene
  When its inputs match play
  Then the shared implementation determines the behaviour it presents
  And its tool controls and measurements follow the tool's contract

Scenario: Isolate a design question
  Given an experiment with declared conditions and a substituted part
  When the designer changes an experimental value
  Then that instance shows the experimental result using the surrounding shared machinery
  And other instances and production defaults retain their settings

Scenario: Improve a shared part
  Given a change governed by a shared component's contract
  When that component changes
  Then play and Lab consumers receive the same shared change
  And verification covers the affected consumers

Scenario: Navigate between development tools
  Given Lab, Studies and Design system share navigation under /lab routes
  When a reader opens Studies or Design system
  Then the destination follows its own contract
  And its route does not make it a Lab-owned feature

Scenario: Navigate Lab tools
  Given a Lab page at the Factory minimum viewport width
  When I inspect the navigation beneath the full-width header
  Then the shared Tray shows Index, the Lab's registry groups in order, and Back to Game
  And only the deepest listed destination covering the current path is marked current, with Index current only at /lab
  And the tray scrolls independently of the main stage

Scenario: Change a hosted game feature
  Given a Lab inspector hosts a game effect
  When the effect's production appearance needs to change
  Then its game-owned contract and shared implementation govern the change
  And the Lab owns the developer tool and its workflow

Scenario: Explore configuration or run a test
  Given a Lab tool for configuring or testing a game system
  When a developer explores settings or runs a test case
  Then the tool contract governs the workflow and reported results
  And the game system retains ownership of configuration meaning and behaviour

Scenario: Exercise an encounter in a tool
  Given a Lab encounter using the production simulation
  When it completes and displays measurements
  Then the results remain in the tool
  And it submits no leaderboard score
```
