---
generated:
  by: "anthropic-claude-code/claude-fable-5-2"
  at: "2026-12-07T11:00:41Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-07T11:03:10Z"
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

State the measurement conditions beside the table. The Light ion reference places exactly one centered nozzle exhausting straight aft on each measured chassis. Moving mass includes the bare chassis and one Light ion. Use its production strength and speed contribution, the chassis base speed and the shared engine impulse with its speed-dependent thrust fade. Start with zero velocity and spin. Hold full forward thrust with energy supplied throughout, free of steering, AI, gravity, contacts and other forces. Sample at completed game ticks using the [flight simulation's substeps](../../../../packages/mode-a/src/lib/simulation.ts). Identify this mount as experimental wherever the production fitting rules require a different arrangement.

Read current [chassis and part definitions](../../../../packages/mode-a/src/lib/schemas/loadout.ts) and use the shared [stabilizer geometry](../../../../packages/mode-a/src/lib/stabilizers.ts) and [flight laws](../../../../packages/mode-a/src/lib/build-flight.ts).

Label an undefined numeric value by name, such as **Missing mass**. Use visible text so the distinction survives without colour. Report a missing value as an error only when its governing game contract requires it. Preserve a defined zero as a numeric reading.

| Body | Readings outside the chassis model | System boundary |
| --- | --- | --- |
| Player ships | Use the chassis measurements. | Wraps to the opposite side and remains in play. [Survival](../../game/survival/spec.md) |
| A/H-K Mk.1 | Use the chassis measurements. | Wraps unless committed to departure. Running out of energy commits the carrier to leaving permanently at the boundary. [Mk.1 pilot](../../game/enemy-ai/ahk-mk-1/spec.md) · [Flight behaviour](../../../../packages/mode-a/src/lib/gauntlet.ts) |
| Drone | Use the chassis measurements for its bare mass, base speed and built-in drone stabilizers. The Drone accepts no fitting, so its ion measurements replace the reference Light ion with its built-in drone engine. Moving mass is the bare Drone alone. Use the drone engine’s strength and speed contribution under the same burn conditions. Show **Drone engine** as visible text with those readings. [Drone flight values](../../game/drone-launcher/spec.md#constraints) | Wraps to the opposite side and keeps its velocity. [Drone Launcher](../../game/drone-launcher/spec.md) |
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

  Scenario: Read the Drone's own engine
    Given the Drone has a bare mass, a base speed, built-in drone stabilizers and a built-in drone engine, and accepts no fitting
    When a developer reads its row
    Then its mass, base speed and stabilizers-only turn show numeric readings
    And its ion cells show numeric readings measured with the drone engine and identify Drone engine
    And those readings count no Light ion mass, strength or speed contribution
    And the boundary entry says it wraps and keeps its velocity

  Scenario: Read the carrier's conditional departure
    Given an A/H-K Mk.1 can reach the system edge during ordinary flight or after depleting its energy
    When a developer compares its boundary entry with a player ship's
    Then the player ship's entry describes wrapping to the opposite side
    And the carrier's entry distinguishes ordinary wrapping from permanent departure after depletion
```
