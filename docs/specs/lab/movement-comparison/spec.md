---
generated:
  by: "claude-code/claude-fable-5-2"
  at: "2026-12-07T13:58:12Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-07T14:00:35Z"
---

# Movement comparison

## Context

This Lab page compares how ships, drones and derelicts move in Void Drift. It brings their movement values together for tuning and shows where a value is missing or a body follows a different rule, such as what happens when it reaches the system boundary.

## Blueprint

The [Lab](../spec.md) lists **Movement comparison** under **Ships and world** in its sidebar and index. At `/lab/movement-comparison`, a compact, read-only native table shows one row per player chassis in catalogue order, including previews, followed by A/H-K Mk.1 (hostile), Drone and Derelict. The first column pairs each name with its shared [production ship art](../../../../packages/mode-a/src/lib/build-renderer.ts), free of weapons, fitted equipment and exhaust. Use the [base drone art](../../../../packages/mode-a/src/lib/drone-art.ts) and [intact wreck art](../../../../packages/mode-a/src/lib/derelict-renderer.ts) for their rows. Use a common orientation and fit each thumbnail individually. Use the wide Lab stage and keep the metric headings and burn-time grouping legible at the supported minimum width of 1280 CSS pixels.

| Column, in display order | Reading |
| --- | --- |
| Mass (game mass units) | Mass of the body before fitting any equipment. |
| Speed (u/s) | Chassis base speed before engine contributions to the powered cruise ceiling. External forces can carry a ship above that ceiling. |
| Turn (°/s) | Magnitude of steady angular velocity reached from rest under a sustained clockwise turn command. Remove all fitted equipment, including main engines. Enable built-in stabilizers even where optional. Apply full power using the chassis outlet geometry, bare-hull inertia and production turn law. |
| IonC acc. (u/s²) | Initial acceleration of the reference Light ion burn: forward speed gained in the first production substep divided by its duration. |
| IonC burn speed (u/s) | Four columns under one group heading show speed after 0.25, 0.5, 1 and 2 seconds of the same continuous burn. |
| Warp | Outcome when the body crosses the system edge: **Flip** when it wraps to the opposite side and stays in play, **Warp** when it leaves the system. |

Qualify a reading in a footnote directly under the table, and put a marker on the reading that links to its footnote. Readings that share a qualification share one footnote. Body-name cells carry the name and art alone. Where a condition changes the boundary outcome, show both terms in the Warp cell.

| Footnoted reading | The footnote states |
| --- | --- |
| Warp cell with a conditional outcome | The condition that decides between the two outcomes. |
| IonC acc. and every IonC burn speed of a chassis whose production fitting rules require a Light ion arrangement other than one centered nozzle | The reading is synthetic: production fitting requires a different Light ion arrangement. |
| IonC acc. and every IonC burn speed of a body that cannot fit a Light ion: A/H-K Mk.1 and Drone | The reading is synthetic: the body does not support fitting the engine. |
| Drone Turn | The measurement uses the built-in drone stabilizers alone. |
| Derelict Speed | The encounter sets the initial drift and spin. |

State the measurement conditions beside the table. For each body with defined bare mass and base speed, the reference burn uses exactly one centered Light ion nozzle exhausting straight aft, even if the body cannot fit a Light ion. Add the Light ion's mass to the bare body mass for the burn. Use only the Light ion's production strength and speed contribution, the body's base speed and the shared engine impulse with its speed-dependent thrust fade. Start with zero velocity and spin. Hold full forward thrust with energy supplied throughout, free of steering, AI, gravity, contacts and other forces. Sample at completed game ticks using the [flight simulation's substeps](../../../../packages/mode-a/src/lib/simulation.ts). A reading is synthetic wherever no flyable build has this mount. Call it synthetic, and keep a body that cannot fit the engine at all distinct from a chassis whose production fitting rules require a different arrangement. The comparison does not change production fittings or flight.

Read current [chassis and part definitions](../../../../packages/mode-a/src/lib/schemas/loadout.ts) and use the shared [stabilizer geometry](../../../../packages/mode-a/src/lib/stabilizers.ts) and [flight laws](../../../../packages/mode-a/src/lib/build-flight.ts).

Label an undefined numeric value by name, such as **Missing mass**. Use visible text so the distinction survives without colour. Report a missing value as an error only when its governing game contract requires it. Preserve a defined zero as a numeric reading.

| Body | Readings outside the chassis model | Warp |
| --- | --- | --- |
| Player ships | Use the chassis measurements. | **Flip**. [Survival](../../game/survival/spec.md) |
| A/H-K Mk.1 | Use the chassis measurements. | **Flip/Warp**: the carrier flips to the opposite side unless committed to departure, and depleted energy commits it to warp out of the system permanently at the boundary. [Mk.1 pilot](../../game/enemy-ai/ahk-mk-1/spec.md) · [Flight behaviour](../../../../packages/mode-a/src/lib/gauntlet.ts) |
| Drone | Report its bare mass and base speed as numbers. Measure turn with its built-in drone stabilizers alone. Use the common Light ion reference for acceleration and burn speeds, excluding the built-in drone engine. [Drone flight values](../../game/drone-launcher/spec.md#constraints) | **Flip**. [Drone Launcher](../../game/drone-launcher/spec.md) |
| Intact Derelict | **Missing mass**. Its initial drift and spin come from the encounter. Show **Passive drift** for base speed, **No stabilizers** for the turn and **No engine** for the ion measurements. [Derelict](../../game/world/derelict/spec.md) | **Warp**. [System edge](../../game/world/derelict/spec.md) |

Use the body's current rules when definitions change.

## Scenarios

```gherkin
Feature: Movement comparison

  Scenario: Compare a required engine pair with a single-nozzle hull
    Given the Fiddler requires a paired aft fitting and the Wasp accepts one central Light ion
    When a developer compares their burn speeds
    Then each row measures one Light ion with its mass counted once
    And the Wasp's ion readings carry no footnote marker
    And each Fiddler ion reading links to a footnote under the table
    And that footnote calls the reading synthetic because the Fiddler's production fitting requires a different Light ion arrangement

  Scenario: Inspect the hostile carrier
    Given the A/H-K Mk.1 has two built-in stabilizer pairs and a fixed combat fitting
    When a developer reads its row
    Then the turn measurement includes both stabilizer pairs on the bare carrier
    And the burn measurement includes only the chassis and one reference Light ion
    And both measurements exclude the fixed combat fitting
    And each ion reading links to a footnote that calls it synthetic because the carrier cannot fit a Light ion
    And the cell under its name holds no explanatory note

  Scenario: Inspect a moving wreck
    Given an intact Derelict can drift and spin in flight
    When a developer reads its row
    Then its intact hull is visible
    And its mass reads Missing mass even though it has an initial velocity
    And its turn reads No stabilizers
    And its Passive drift reading links to a footnote attributing its initial drift and spin to the encounter
    And its Warp cell reads Warp

  Scenario: Compare a Drone that accepts no fitting
    Given the Drone has a bare mass, a base speed, built-in drone stabilizers and a built-in drone engine, and accepts no fitting
    When a developer reads its row
    Then its bare mass, base speed and turn using only its built-in drone stabilizers show numeric readings
    And its ion cells show numeric readings for the bare Drone plus one centered Light ion, using that Light ion's mass, strength and speed contribution instead of the built-in engine
    And its turn reading links to a footnote naming the built-in drone stabilizers
    And each ion reading links to the footnote it shares with the A/H-K Mk.1
    And that footnote differs from the one on a player chassis whose fitting rules require another arrangement
    And its Warp cell reads Flip

  Scenario: Read the carrier's conditional departure
    Given an A/H-K Mk.1 can reach the system edge during ordinary flight or after depleting its energy
    When a developer compares its Warp cell with a player ship's
    Then the player ship's cell reads Flip
    And the carrier's cell reads Flip/Warp with a marker linking to its footnote
    And the footnote under the table distinguishes flipping to the opposite side from permanent departure after depletion
```
