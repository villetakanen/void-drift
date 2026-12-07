---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-07T12:01:55Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-07T12:29:58Z"
---

# Ships

## Context

A ship has a chassis and a fitting. The chassis gives the craft its shape and fixes its mounts. The chassis, slotted parts and internal equipment together determine how the craft moves and what it can do.

Hull strength and energy capacity describe the assembled ship, and fitted storage adds to its base energy capacity. Remaining hull and stored energy describe its condition in flight.

## Blueprint

### Architecture

For player and NPC ships, the chassis defines the frame and mount layout. It sets chassis mass, base speed and size, places each slot and engine mount, and fixes the [position and exhaust direction of each stabilizer outlet](../../../../packages/mode-a/src/lib/stabilizers.ts).

The fitting records which part occupies each slot. The [fitting rules](../../../../packages/mode-a/src/lib/schemas/loadout.ts) reject incompatible parts. Linked slots take the same part. Required main-engine slots always carry an engine. Other slots may be empty.

The assembled ship derives its performance from the chassis and fitted parts. Each slotted part uses the position and orientation of its chassis mount. Performance estimates, drawing, exhaust and collision use that same geometry. Internal equipment occupies no slot and adds no mass. Ship views omit it from the drawing.

For the [Hangar schematic](../hangar/spec.md#constraints) alone, production chassis authors record each linked pair in `slotLinkLines`. The secondary mount identifies the pair. Its entry gives the finite crossbar position along ship-local +x. Chassis without linked pairs supply an empty map.

### Constraints

**Propulsion.** The powered cruise ceiling adds every installed main engine’s cruise contribution to chassis base speed, including idle, uncommanded and unpowered engines. Continuous forward acceleration tapers linearly to zero at that speed. Coasting and gravity can carry the ship above it. Gravity and friction constants apply across all fittings and chassis.

| Linked drive on a chassis with linkable aft engines | Input required to command aft thrust |
| --- | --- |
| Off (default) | Both inputs together |
| On | Either input, or both |

A commanded engine fires only when ready and powered.

**Energy.** A ship starts at full capacity. Installed collectors determine which energy sources it can use. Additional collectors increase collection from their source, up to the ship’s storage capacity. Life support draws energy at a constant rate. While the pilot holds thrust, the engines can use incoming charge as it arrives, up to the energy available.

**Stabilizers.** Optional stabilizers default to on. Loading a fitting restores their saved setting. Built-in stabilizers stay on. Stabilizer energy draw scales with use. The fitting, available energy and turn limit bound turn assistance.

### A/H-K Mk.1

The A/H-K Mk.1 uses a fixed hostile build in [Gauntlet](../gauntlet/spec.md)
and [Playground Survival](../survival/spec.md). It is not a player profile,
loadout or store option, and never appears as the player's ship in a score
record. The [Mk.1 pilot](../enemy-ai/ahk-mk-1/spec.md) owns its combat behaviour.

The [Hunter-Killer study, sections 02.2–02.6](../../../../apps/web/src/content/lab/studies/hunter-killer-2026-12-06.mdx)
is the reference for the hull and mount layout, not the production fitting.
The hull is Fighter-width with no cockpit. The hull and spine use ADVmk.2 two
stops lighter than the draft; the dark meshes keep the original Weapon ramp
gunmetal stops. The fixed fitting uses two Heavy ion engines in the same
angled, linked side mounts specified for the study’s Light ions, with no
change to their position or angle. Ion Point Defence occupies the port aft
mount and a Drone Launcher occupies the starboard aft mount. Production ship
source owns the detailed geometry.

| Property | Baseline |
| --- | --- |
| Mass | 70 bare; 137.5 assembled |
| Powered cruise ceiling | 381 u/s (359 u/s chassis base + 11 u/s per engine) |
| Turn cap | 195°/s |
| Hull strength | 0.8 times base hull strength |
| Energy capacity | 200 E |
| Life support | 0.2 E/s |
| Collection | 1 E/s in a planet’s gravity well; no solar collection |

Both built-in nose stabilizer pairs act together. For turn assistance and
spin braking, the appropriate outlet from each pair fires from its own mount.
Together they draw twice the energy of one pair at the same duty.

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

  Scenario: Both Mk.1 nose pairs assist and brake
    Given an A/H-K Mk.1 with enough energy for its stabilizers
    When its pilot commands a turn
    Then the outlets assigned to that turn fire from both nose pairs together
    When the pilot releases the turn while the ship is still spinning
    Then the braking outlets fire from both pairs together without reversing the spin

  Scenario: Linked drive commands
    Given a chassis with linkable aft engines and linked engines switched on
    When either input is held
    Then aft engines are commanded subject to energy and engine readiness
    When neither input is held
    Then no aft thrust is commanded
```
