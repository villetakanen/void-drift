---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-13T18:53:31Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-13T18:55:29Z"
---

# Ships

## Context

A ship has a chassis and a fitting. The chassis gives the craft its shape and fixes its mounts. The chassis, slotted parts and internal equipment together determine how the craft moves and what it can do. A pilot sees the chassis they fly, even when its finish or other cosmetic details change.

Hull strength and energy capacity describe the assembled ship, and fitted storage adds to its base energy capacity. Remaining hull and stored energy describe its condition in flight.

## Blueprint

### Architecture

The Core chassis defines the ship’s dimensions, mount layout, base contact radius, mass, base speed, and intrinsic handling, including turn response. For player and NPC ships alike, it sets the position and orientation of slot and engine mounts on the frame, including the side-engine angle, and declares its stabilizer pairs.

The chassis explicitly authors each stabilizer outlet’s position and direction relative to the ship-local origin. Wing, canopy, cockpit and slot edits do not implicitly move or reorient an outlet. Flight forces, visible slits and exhaust plumes use the same mount data.

The fitting records which part occupies each slot. The [fitting rules](../../../../packages/mode-a/src/lib/schemas/loadout.ts) reject incompatible parts. Linked slots take the same part but remain separate physical mounts. Fitting linkage sets what is installed; command grouping sets which engines receive a command together. Required main-engine slots always carry an engine. Other slots may be empty. Mode A supplies the fitting and roster rules, flight simulation, and save schemas. The web shell persists the [active ship and per-chassis fittings](../../game/active-ship/spec.md) in the browser. Core supplies the physical definitions, not mode state or save formats.

The assembled ship derives its performance from the chassis and fitted parts. Slot counts reflect physical slots; mass, energy and performance estimates count each installed part once per occupied mount, even when two mounts share a fitting choice or a command. Each part uses its mount’s position and orientation in both the Hangar and flight, including whether it draws over or beneath the hull. Performance estimates, drawing, exhaust and collision use the same fitted geometry. Built-in stabilizers are not fitting slots. Internal equipment occupies no slot and adds no mass. Ship views omit it from the drawing.

For the [Hangar schematic](../../game/hangar/spec.md#constraints) alone, production chassis authors record each linked pair in `slotLinkLines`. The secondary mount identifies the pair. Its entry gives the finite crossbar position along ship-local +x. Chassis without linked pairs supply an empty map.

Ship definitions live in [`packages/core/src/ships/`](../../../../packages/core/src/ships/). Game packages such as Mode A use rosters that reference existing Core ship definitions.

Ship artwork masters live in [`packages/core/assets/ships/`](../../../../packages/core/assets/ships/). Mode A and future game packages consume ship artwork from Core, which chooses its internal representation. Artwork alone does not define a playable build. Core contains both the physical definitions and artwork for the Wasp and [LHI Bug](bug/spec.md). Production ships do not load study code or assets.

In production Core and its game consumers, a playable ship’s drawing, mounts, contact geometry and turning response must describe the same physical chassis. Do not use one chassis’s drawing with another chassis’s physics. The chassis can supply its own contact and turning parameters independently of the drawing; physics need not read rendered pixels or drawing polygons at runtime. A collision bound can differ from the shape used to determine physical contact. Cosmetic-only edits leave contact geometry and handling unchanged.

### Constraints

**Propulsion.** The powered cruise ceiling adds every installed main engine’s cruise contribution to chassis base speed, including idle, uncommanded and unpowered engines. Continuous forward acceleration tapers linearly to zero at that speed. Coasting and gravity can carry the ship above it. Gravity and friction constants apply across all fittings and chassis.

| Linked drive on a chassis with linkable aft engines | Input required to command aft thrust |
| --- | --- |
| Off (default) | Both inputs together |
| On | Either input, or both |

[Controls](../../game/controls/spec.md) resolves pilot input, including inversion, before flight maps it to engine and stabilizer commands. Consumers derive mount count and command mapping from chassis configuration and fitting options, not ship identity. Mount geometry does not determine command grouping. Continuous, delayed and [Fission](../../game/fission-engine/spec.md) engines follow the same command mapping.

Each actual burn pushes along its mount’s thrust axis and contributes torque according to that axis’s leverage about the flight pivot. A line of thrust through the pivot contributes no torque. A commanded engine fires only when ready and powered. A Fission group ignites only when the whole commanded group is ready and funded and its kick can change velocity or spin. Each firing nozzle incurs one ignition charge, contributes its own impulse, starts recovery and emits one ignition event. Flight output follows the physical outlet that delivered it; exhaust and lighting use that outlet’s pose, keeping main-engine and stabilizer output distinct.

**Energy.** A ship starts at full capacity. Installed collectors determine which energy sources it can use. Additional collectors increase collection from their source, up to the ship’s storage capacity. Life support draws energy at a constant rate. While the pilot holds thrust, the engines can use incoming charge as it arrives, up to the energy available.

**Turning inertia.** Turning inertia is the assembled mass times an intrinsic chassis factor that reflects the physical hull’s length and width in the plane of rotation. The chassis supplies the factor as physical data; cosmetic changes such as canopy detailing do not alter it. Moving or reorienting a stabilizer mount changes its leverage, not turning inertia. Existing chassis keep their factors and turn caps.

**Stabilizers.** A chassis can declare multiple optional pairs. One fitting value controls all its optional pairs: it defaults to on, loading a fitting restores its saved value, and off disables every optional pair together. Built-in stabilizers stay enabled.

Enabled outlets assigned to assist a turn or brake spin fire together from their own mounts, and only when powered. The A/H-K Mk.1 fires same-side outlets across its pairs; the Wasp and Fiddler fire opposing-side outlets. The fitting, available energy and turn limit bound turn assistance.

Each chassis declares how it prices a stabilizer burn. It charges either one pair’s draw at the burn duty for the whole active group, or the sum of the active pairs’ draws at their respective duties. The Wasp and Fiddler pay one pair’s draw for the group; the A/H-K Mk.1 pays per active pair.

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

  Scenario: A linked fitting still occupies two mounts
    Given a ship with two main-engine mounts linked for fitting
    When the pilot fits an engine to the linked slots
    Then the build shows an engine at each mount
    And both engines count toward fitted mass and the cruise ceiling

  Scenario: A single Fission nozzle pays once per ignition
    Given a ship at rest with one ready Fission nozzle whose thrust axis passes through the pivot
    And its funded headroom can pay for exactly one ignition
    When the pilot commands that nozzle
    Then the ship receives one kick without added spin and pays for one ignition
    And the nozzle starts recovery and emits one ignition event from its fitted pose
    When the command is still held but the nozzle is recovering
    Then there is no second kick, ignition debit or ignition event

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

  Scenario: One fitting value controls two optional pairs
    Given a chassis with two optional stabilizer pairs and a fitting with no saved stabilizer value
    When the fitting is loaded and the pilot turns with power available
    Then the assigned outlets from both pairs fire together
    When the pilot loads a fitting for that chassis with stabilizers saved off and turns again
    Then neither optional pair fires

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
