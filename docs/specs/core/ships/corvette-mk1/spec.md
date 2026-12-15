---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T07:22:46Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-15T07:42:42Z"
---

# Advance X-D Pursuit Corvette Mk.1

## Context

The X-D is a heavy Advance pursuit ship. Its weight comes from machinery and a generous fitting rather than an armour upgrade. Angled side engines let it accelerate through a turn; fitting both pairs trades added mass and power draw for more thrust.

## Blueprint

### Architecture

- [Core chassis directory](../../../../../packages/core/src/ships/) — chassis definition, handling and mounts.
- [Core ship artwork directory](../../../../../packages/core/assets/ships/) — hull artwork.
- [Ships](../spec.md) defines shared chassis and flight rules.
- [Playground](../../../game/playground/spec.md#constraints) defines release eligibility.
- [Hangar](../../../game/hangar/spec.md#build-links) defines build links.

### Constraints

The bare chassis has mass 127, a base speed of 312 u/s and hull strength 110 (`hullMultiplier: 1.1`). Its energy parameters are `baseCapacity: 140`, `baseSolar: 1` and `lifeSupportDrain: 0.72`. Core chassis data defines the turn cap (`maxTurn`), mount geometry and layers, and stabilizer configuration.

The ten physical mounts use these identities in [Hangar build links](../../../game/hangar/spec.md#build-links):

| Label | Physical mounts |
| --- | --- |
| Side pair 1 | Forward linked angled side-engine pair, port primary and starboard follower |
| Side pair 2 | Rear linked angled side-engine pair, port primary and starboard follower |
| 05–06 | Forward equipment mounts, port and starboard |
| 07–08 | Midship equipment mounts, port and starboard |
| 09–10 | Universal mounts, port and starboard |

The two independently fitted side pairs serve as alternative propulsion pairs. Each equipment and universal mount is fitted independently. The universal mounts also accept engines, configured as linkable forward-only aft drives that produce no steering torque even off-centre. [Ships](../spec.md#constraints) defines the resulting engine commands and firing rules; [Parts](../../../game/parts/spec.md#constraints) defines fitting validity.

The starter fitting has four Light ion engines: one at each mount in side pairs 1 and 2. Mounts 05–10 are empty.

## Scenarios

```gherkin
Feature: Advance X-D Pursuit Corvette Mk.1

  Scenario: Fly the starter fitting
    Given Playground is On and I have no saved X-D fitting
    When I choose the X-D in the Hangar
    Then the Hangar shows four Light ion engines in side pairs 1 and 2 and nothing in mounts 05–10
    When I launch with the fitting unchanged
    Then I fly with those four engines and mounts 05–10 remain empty

  Scenario: Turn with only pair 2 fitted
    Given the X-D has continuous Light ion engines in side pair 2 and side pair 1 is empty
    And the universal mounts carry equipment
    And there is enough energy to power the commanded engines throughout
    When I command a turn
    Then only the corresponding main engine in pair 2 fires
    When I command straight thrust
    Then both engines of pair 2 fire and pair 1 produces no thrust or exhaust

  Scenario: Linked drive adds forward thrust during a turn
    Given the X-D has continuous Light ion engines in both side pairs and one universal mount
    And there is enough energy to power the commanded engines throughout
    And the ship is below its powered cruise ceiling for both turns
    And linked drive is Off
    When I command a turn
    Then the corresponding engine in each side pair fires and the universal engine stays idle
    When I fly the same fitting with linked drive On and command the same turn
    Then the same side engines fire and the universal engine adds forward thrust without steering torque
```
