---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T08:58:50Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-15T09:02:24Z"
---

# Movement comparison

## Context

This Lab page compares how ships, drones and derelicts move in Void Drift. It brings their movement values together for tuning and shows where a value is missing or a body follows a different rule, such as what happens when it reaches the system boundary.

Fitted cruise ceilings show what installed engines contribute without conflating them with the common single-nozzle burn. Ranked mass trends give preview ships a comparison at their slot count without setting fitting limits.

## Blueprint

The [Lab](../spec.md) lists **Movement comparison** under **Ships and world** in its sidebar and index. At `/lab/movement-comparison`, a compact, read-only native table shows one row per player chassis in catalogue order, including previews, followed by A/H-K Mk.1 (hostile), Drone and Derelict. The first column pairs each name with its shared [production ship art](../../../../packages/mode-a/src/lib/build-renderer.ts), free of weapons, fitted equipment and exhaust. Use the [base drone art](../../../../packages/mode-a/src/lib/drone-art.ts) and [intact wreck art](../../../../packages/core/src/lib/derelict/derelict-renderer.ts) for their rows. Use a common orientation and fit each thumbnail individually. Use the wide Lab stage and keep the metric headings and burn-time grouping legible at the supported minimum width of 1280 CSS pixels.

| Column, in display order | Reading |
| --- | --- |
| Mass (game mass units) | Mass of the body before fitting any equipment. |
| Speed (u/s) | Chassis base speed before engine contributions to the powered cruise ceiling. External forces can carry a ship above that ceiling. |
| Turn (°/s) | Magnitude of steady angular velocity reached from rest under a sustained clockwise turn command. Remove all fitted equipment, including main engines. Enable built-in stabilizers even where optional. Apply full power using the chassis outlet geometry, bare-hull inertia and production turn law. |
| All-Light-ion ceiling (u/s) | Powered cruise ceiling with a Light ion in every engine-accepting slot. |
| All-Fission ceiling (u/s) | Powered cruise ceiling with a Fission engine in every engine-accepting slot. |
| IonC acc. (u/s²) | Initial acceleration of the reference Light ion burn: forward speed gained in the first production substep divided by its duration. |
| IonC burn speed (u/s) | Four columns under one group heading show speed after 0.25, 0.5, 1 and 2 seconds of the same continuous burn. |
| Warp | Outcome when the body crosses the system edge: **Flip** when it wraps to the opposite side and stays in play, **Warp** when it leaves the system. |

For each player-ship ceiling, use `buildStats` on a valid production fitting and follow the [Ships rules for physical mounts and cruise ceilings](../../core/ships/spec.md#constraints). The ceiling is an installed-engine figure, not a measured burn speed or a claim of ranked eligibility.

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
| A/H-K Mk.1 | Use the chassis measurements. Show **Fixed fitting** in both ceiling cells. | **Flip/Warp**: the carrier flips to the opposite side unless committed to departure, and depleted energy commits it to warp out of the system permanently at the boundary. [Mk.1 pilot](../../game/enemy-ai/ahk-mk-1/spec.md) · [Flight behaviour](../../../../packages/mode-a/src/lib/gauntlet.ts) |
| Drone | Report its bare mass and base speed as numbers. Measure turn with its built-in drone stabilizers alone. Use the common Light ion reference for acceleration and burn speeds, excluding the built-in drone engine. Show **No engine fitting** in both ceiling cells: its engine is built in. [Drone flight values](../../game/drone-launcher/spec.md#constraints) | **Flip**. [Drone Launcher](../../game/drone-launcher/spec.md) |
| Intact Derelict | **Missing mass**. Its initial drift and spin come from the encounter. Show **Passive drift** for base speed, **No stabilizers** for the turn and **No engine** for both ceilings and the ion measurements. [Derelict](../../core/derelict/spec.md) | **Warp**. [System edge](../../core/derelict/spec.md#scenarios) |

Use the body's current rules when definitions change.

### Mass by physical slots

Below the table and its footnotes, plot mass in game mass units against the number of physical fitting slots on each chassis in the active `PLAYER_ROSTER`. Count all mounts, occupied or empty, once each, including linked followers. Neither built-in nor optional stabilizers count as fitting slots.

Show bare chassis mass, the mass of the lightest flyable legal fitting and the production starter fitting mass for each ship. For ranked ships, also show the mass of the heaviest legal ranked fitting. Use the shared [fitting rules](../../game/parts/spec.md#constraints) for both extrema, including required propulsion and linked pairs, and count each fitted part's mass once per occupied mount. Starter points use `starterLoadout`, not a saved fitting.

Use the active [release roster](../../game/playground/spec.md#architecture): `chassisClass` determines which ships are ranked (`scored`), and `partClass` determines which parts can enter either ranked fitting extremum. Apply the release overrides before finding the lightest or heaviest ranked fitting; do not filter by catalog defaults first. Assess preview ships' lightest flyable fittings under Playground rules. Mark every preview ship as **Preview** with visible text or a keyed legend, not colour alone.

When ranked ships span at least two distinct slot counts, fit separate unweighted least-squares lines to their lightest and heaviest legal fitting masses. Extend both lines across the plotted slot range, including preview slot counts outside the ranked range. Label the minimum and maximum trends as ranked references, not fitting limits. If ranked ships span fewer than two distinct slot counts, keep plotting individual ship points and show a note that the ranked trend lines are unavailable.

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

  Scenario: Compare installed cruise ceilings with the IonC burn
    Given Corvette Mk.1 has two linked side engine pairs and two engine-capable universal mounts
    And Wasp and Bug each have one engine mount
    When a developer reads the Movement table
    Then All-Light-ion ceiling and All-Fission ceiling are the two columns immediately before IonC acc. in the same table
    And each ceiling adds six contributions from its named engine to Corvette Mk.1's base speed and one to Wasp's and Bug's respective base speeds
    And Corvette Mk.1's IonC readings still use one synthetic centered Light ion and link to the different-arrangement footnote
    And both ceiling cells read Fixed fitting for A/H-K Mk.1, No engine fitting for Drone, and No engine for Intact Derelict

  Scenario: Compare preview masses against the active release's ranked fittings
    Given the active release roster classes Fighter Mk.2, Fission, Drone Launcher and Service ion as scored despite their preview catalog defaults
    And Wasp is ranked and the ranked ships span at least two distinct slot counts
    And Bug and Corvette Mk.1 are preview members of that roster
    When a developer reads the mass plot below the table
    Then Fighter Mk.2 contributes to both ranked trend lines
    And both ranked mass extrema consider Fission, Drone Launcher and Service ion wherever the fitting rules allow them
    And Wasp's lightest flyable and heaviest ranked points show the minimum and maximum masses of legal Wasp fittings using parts eligible under that roster
    And visible text identifies Bug at two slots and Corvette Mk.1 at ten slots as previews
    And neither preview contributes to either ranked trend line
    And the ranked reference lines extend across the preview slot counts without setting fitting limits

  Scenario: Compare ship masses when ranked ships share a slot count
    Given all ranked ships in the active roster have the same physical slot count
    And a preview ship has a different slot count
    When a developer reads the mass plot
    Then the plot shows individual ship points without ranked trend lines
    And a visible note says the ranked trend lines are unavailable
```
