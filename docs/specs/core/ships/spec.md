---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-08T19:00:54Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-08T19:01:15Z"
---

# Ships

## Context

A ship has a chassis and a fitting. The chassis gives the craft its shape and fixes its mounts. The chassis, slotted parts and internal equipment together determine how the craft moves and what it can do.

Hull strength and energy capacity describe the assembled ship, and fitted storage adds to its base energy capacity. Remaining hull and stored energy describe its condition in flight.

## Blueprint

### Architecture

The Core chassis defines the ship’s dimensions, mount layout, base contact radius, mass, base speed, and intrinsic handling. For player and NPC ships alike, it sets the position and orientation of slot and engine mounts on the frame, including the side-engine angle, and fixes the [position and exhaust direction of each stabilizer outlet](../../../../packages/mode-a/src/lib/stabilizers.ts). Intrinsic handling includes turn response.

The fitting records which part occupies each slot. The [fitting rules](../../../../packages/mode-a/src/lib/schemas/loadout.ts) reject incompatible parts. Linked slots take the same part. Required main-engine slots always carry an engine. Other slots may be empty.

The assembled ship derives its performance from the chassis and fitted parts. Each slotted part uses the position and orientation of its chassis mount. Performance estimates, drawing, exhaust and collision use that same geometry. Internal equipment occupies no slot and adds no mass. Ship views omit it from the drawing.

For the [Hangar schematic](../../game/hangar/spec.md#constraints) alone, production chassis authors record each linked pair in `slotLinkLines`. The secondary mount identifies the pair. Its entry gives the finite crossbar position along ship-local +x. Chassis without linked pairs supply an empty map.

Ship definitions live in [`packages/core/src/ships/`](../../../../packages/core/src/ships/). Game packages such as Mode A use rosters that reference existing Core ship definitions.

Ship artwork masters live in [`packages/core/assets/ships/`](../../../../packages/core/assets/ships/). Mode A and future game packages consume ship artwork from Core, which chooses its internal representation. Artwork does not define a playable build.

### Constraints

**Propulsion.** The powered cruise ceiling adds every installed main engine’s cruise contribution to chassis base speed, including idle, uncommanded and unpowered engines. Continuous forward acceleration tapers linearly to zero at that speed. Coasting and gravity can carry the ship above it. Gravity and friction constants apply across all fittings and chassis.

| Linked drive on a chassis with linkable aft engines | Input required to command aft thrust |
| --- | --- |
| Off (default) | Both inputs together |
| On | Either input, or both |

A commanded engine fires only when ready and powered.

**Energy.** A ship starts at full capacity. Installed collectors determine which energy sources it can use. Additional collectors increase collection from their source, up to the ship’s storage capacity. Life support draws energy at a constant rate. While the pilot holds thrust, the engines can use incoming charge as it arrives, up to the energy available.

**Stabilizers.** Optional stabilizers default to on. Loading a fitting restores their saved setting. Built-in stabilizers stay on. Stabilizer energy draw scales with use. The fitting, available energy and turn limit bound turn assistance.

On a chassis configured with multiple built-in stabilizer pairs, the outlets
assigned to assist a turn or brake spin fire together from their own mounts.
When the chassis charges per pair, total stabilizer draw is the sum of the
active pairs’ draws at their burn duty.

## Scenarios

```gherkin
Feature: Ships

  Scenario: Equipment keeps its mount in flight
    Given a ship with an equipment slot fitted
    When the pilot takes that build from the Hangar into flight
    Then the part appears at the position its chassis defines for that slot in both views
    And it draws on the same side of the chassis artwork, above or beneath it as that mount requires

  Scenario: Installed engines set one ceiling
    Given a ship with two kinds of main engine fitted, one idle
    When its figures are derived
    Then the ceiling includes the chassis base speed and both engine contributions
    And the ceiling and contributions shown in the Hangar match the build flown

  Scenario: Gravity carries a ship past its ceiling
    Given a ship moving faster than its cruise ceiling
    When the player coasts, brakes or steers
    Then propulsion does not clip its speed to the ceiling
    And braking and steering remain available

  Scenario: Heavier fittings fly heavier
    Given a ship with an empty compatible slot in the Hangar
    When the player fits a part with mass in that slot
    Then its estimated acceleration and turn rate fall
    And the ship flies with those figures

  Scenario: Built-in stabilizers stay on
    Given a chassis with built-in stabilizers and a stored fitting with them off
    When the fitting is loaded
    Then the stabilizers are on

  Scenario: Stabilizers assist a turn and brake on release
    Given a chassis configured for stabilizer-assisted turning and spin braking, with its stabilizers on and powered
    When the pilot commands a turn
    Then the outlets assigned to that turn fire from their chassis-defined mounts to reinforce it
    When the input is released
    Then the stabilizers brake spin without reversing it

  Scenario: Multiple built-in pairs assist and brake together
    Given a chassis with two built-in stabilizer pairs, each drawing the same energy separately, and enough energy to power both
    When its pilot commands a turn
    Then the outlets assigned to that turn fire from both pairs together
    And the pairs use twice the energy of one pair at the same duty
    When the pilot releases the turn while the ship is still spinning
    Then the braking outlets fire from both pairs together without reversing the spin

  Scenario: Linked drive commands
    Given a chassis with linkable aft engines and linked engines switched on
    When either input is held
    Then aft engines are commanded subject to energy and engine readiness
    When neither input is held
    Then no aft thrust is commanded
```
