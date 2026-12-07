---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-07T11:47:43Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-07T11:58:37Z"
---

# Movement comparison

## Context

This Lab page compares how ships, drones and derelicts move in Void Drift. It brings their movement values together for tuning and shows where a value is missing or a body follows a different rule, such as what happens when it reaches the system boundary.

## Blueprint

The [Lab](../spec.md) lists **Movement comparison** under **Ships and world** in its sidebar and index. At `/lab/movement-comparison`, a compact, read-only native table shows one row per player chassis in catalogue order, including previews, followed by A/H-K Mk.1 (hostile), Drone and Derelict. The first column pairs each name with its shared [production ship art](../../../../packages/mode-a/src/lib/build-renderer.ts), free of weapons, fitted equipment and exhaust. Use the [base drone art](../../../../packages/mode-a/src/lib/drone-art.ts) and [intact wreck art](../../../../packages/mode-a/src/lib/derelict-renderer.ts) for their rows. Use a common orientation and fit each thumbnail individually. Use the wide Lab stage and keep the metric headings and burn-time grouping legible at the supported minimum width of 1280 CSS pixels.

| Column, in display order | Reading |
| --- | --- |
| Bare mass (game mass units) | Mass of the body before fitting any equipment. |
| Base speed (u/s) | Chassis base speed before engine contributions to the powered cruise ceiling. External forces can carry a ship above that ceiling. |
| Stabilizers only (°/s) | Magnitude of steady angular velocity reached from rest under a sustained clockwise turn command. Remove all fitted equipment, including main engines. Enable built-in stabilizers even where optional. Apply full power using the chassis outlet geometry, bare-hull inertia and production turn law. |
| Light ion initial acceleration (u/s²) | Forward speed gained in the first production substep divided by its duration. |
| Light ion burn speed (u/s) | Four columns under one group heading show speed after 0.25, 0.5, 1 and 2 seconds of the same continuous burn. |
| System boundary | Plain-language outcome when the body crosses the system edge, including any condition that changes the outcome. |

State the measurement conditions beside the table. For each body with defined bare mass and base speed, the reference burn uses exactly one hypothetical centered Light ion nozzle exhausting straight aft, even if the body accepts no fitting. Add the Light ion's mass to the bare body mass for the burn. Use only the Light ion's production strength and speed contribution, the body's base speed and the shared engine impulse with its speed-dependent thrust fade. Start with zero velocity and spin. Hold full forward thrust with energy supplied throughout, free of steering, AI, gravity, contacts and other forces. Sample at completed game ticks using the [flight simulation's substeps](../../../../packages/mode-a/src/lib/simulation.ts). Identify this mount as experimental beside the readings wherever the body accepts no fitting or production fitting rules require a different arrangement. The comparison does not change production fittings or flight.

Read current [chassis and part definitions](../../../../packages/mode-a/src/lib/schemas/loadout.ts) and use the shared [stabilizer geometry](../../../../packages/mode-a/src/lib/stabilizers.ts) and [flight laws](../../../../packages/mode-a/src/lib/build-flight.ts).

Label an undefined numeric value by name, such as **Missing mass**. Use visible text so the distinction survives without colour. Report a missing value as an error only when its governing game contract requires it. Preserve a defined zero as a numeric reading.

| Body | Readings outside the chassis model | System boundary |
| --- | --- | --- |
| Player ships | Use the chassis measurements. | Wraps to the opposite side and remains in play. [Survival](../../game/survival/spec.md) |
| A/H-K Mk.1 | Use the chassis measurements. | Wraps unless committed to departure. Running out of energy commits the carrier to leaving permanently at the boundary. [Mk.1 pilot](../../game/enemy-ai/ahk-mk-1/spec.md) · [Flight behaviour](../../../../packages/mode-a/src/lib/gauntlet.ts) |
| Drone | Report its bare mass and base speed as numbers. Measure turn with its built-in drone stabilizers alone. Use the common Light ion reference for acceleration and burn speeds, excluding the built-in drone engine. Identify the centered Light ion as experimental because the Drone accepts no fitting. [Drone flight values](../../game/drone-launcher/spec.md#constraints) | Wraps to the opposite side and keeps its velocity. [Drone Launcher](../../game/drone-launcher/spec.md) |
| Intact Derelict | **Missing mass**. Its initial drift and spin come from the encounter. Show **Passive drift** for base speed, **No stabilizers** for the turn and **No engine** for the ion measurements. [Derelict](../../game/world/derelict/spec.md) | Leaves the system. [System edge](../../game/world/derelict/spec.md) |

Keep the explanation for each body's movement model beside its readings. Use the body's current rules when definitions change.

## Scenarios

```gherkin
Feature: Movement comparison

  Scenario: Compare a required engine pair with a single-nozzle hull
    Given the Fiddler requires a paired aft fitting and the Wasp accepts one central Light ion
    When a developer compares their burn speeds
    Then each row measures one Light ion with its mass counted once
    And the Fiddler reading identifies the hypothetical mounting condition

  Scenario: Inspect the hostile carrier
    Given the A/H-K Mk.1 has two built-in stabilizer pairs and a fixed combat fitting
    When a developer reads its row
    Then the turn measurement includes both stabilizer pairs on the bare carrier
    And the burn measurement includes only the chassis and one reference Light ion
    And both measurements exclude the fixed combat fitting

  Scenario: Inspect a moving wreck
    Given an intact Derelict can drift and spin in flight
    When a developer reads its row
    Then its intact hull is visible
    And its mass reads Missing mass even though it has an initial velocity
    And its turn reads No stabilizers
    And its boundary entry says it leaves the system

  Scenario: Compare a Drone that accepts no fitting
    Given the Drone has a bare mass, a base speed, built-in drone stabilizers and a built-in drone engine, and accepts no fitting
    When a developer reads its row
    Then its bare mass, base speed and turn using only its built-in drone stabilizers show numeric readings
    And its ion cells show numeric readings for the bare Drone plus one centered Light ion, using that Light ion's mass, strength and speed contribution instead of the built-in engine
    And the row identifies the Light ion mount as experimental
    And the boundary entry says it wraps and keeps its velocity

  Scenario: Read the carrier's conditional departure
    Given an A/H-K Mk.1 can reach the system edge during ordinary flight or after depleting its energy
    When a developer compares its boundary entry with a player ship's
    Then the player ship's entry describes wrapping to the opposite side
    And the carrier's entry distinguishes ordinary wrapping from permanent departure after depletion
```
