---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-07T12:31:06Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-07T12:43:02Z"
---

# Drone Launcher

## Context

A pilot can fit a Drone Launcher to send an autonomous craft after an enemy. From the carrier the pilot can follow its rail departure, unpowered coast, ion-powered pursuit and fission burst. A drone that loses its target can return its build energy to the carrier.

The drone is a small craft in its own right: a light body with a base speed, one engine and stabilizers, moved by gravity and the flight laws that move ships. That makes its pursuit readable in ship terms. In a straight line it matches the Fighter in its [starter fitting](../../../../packages/mode-a/src/lib/schemas/loadout.ts), so among player ships only the Scout and Wasp can outrun it and a Fighter at full thrust stays level with it. It gathers spin three times as hard as that Fighter, and its turn limit is the one that suits machine-operated craft.

## Blueprint

### Architecture

The encounter owns each launched drone as a damageable body with its own identity and a link to its carrier. The drone uses [shared targeting](../targeting/spec.md) to select and switch enemies. Combat resolves blast contacts on simulation time and reports detonation and hull-hit events to the [renderer](../render/spec.md).

### Constraints

| Fitting property | Value |
| --- | --- |
| Mass | 17.5 |
| Part category | Weapon. Fits any slot that accepts weapons under the [Parts fitting rules](../parts/spec.md#architecture). |

Player and enemy ships use the same Drone Launcher. Its launch and pursuit ranges come from [DroneLauncherSchema](../../../../packages/mode-a/src/lib/schemas/salvage.ts). The launcher enters play ready. Launch requires weapons permission, an enemy no farther from the carrier’s centre than the launch range, measured centre to centre, and 2 energy per drone payable under the [shared weapon reserve](../parts/spec.md#weapon-operation).

A drone seeks the centre of its enemy or carrier, measured from the drone’s own centre. Launch and pursuit both use direct distances without arena wrap. An enemy or carrier is within pursuit range only when the distance is strictly less than that range. Derelicts are ineligible as pursuit targets. [Ion Point Defence](../ion-point-defence/spec.md) can acquire and hit a hostile drone.

The drone is a body with mass. Gravity acts on it as on ships. Its engine and stabilizers move it under the ships’ [propulsion and stabilizer rules](../ships/spec.md#constraints). The drone engine and drone stabilizer belong to the drone alone; no ship can fit them.

| Drone flight property | Value | Relation to the reference |
| --- | --- | --- |
| Mass | 9 | |
| Chassis base speed | 330 u/s | The Fighter chassis value. |
| Drone engine | One centred engine with 22% of a Light ion’s thrust and a cruise contribution of +32 u/s | The thrust of one standard stabilizer. A Light ion contributes +8 u/s. |
| Forward acceleration from rest | 618 u/s² | The starter Fighter reaches 628 u/s². |
| Powered cruise ceiling | 362 u/s | Equal to the starter Fighter’s. |
| Turn acceleration under a turn command | 610°/s² | Three times the starter Fighter’s 203°/s². |
| Turn limit | 195°/s | Equal to the [A/H-K Mk.1](../ships/spec.md#ah-k-mk1) turn cap. The Fighter’s is 180°/s. |

The engine sits on the centreline, so the drone keeps full forward thrust while it turns. All turning and spin braking come from the drone stabilizers. They work as standard stabilizers do under the ships’ turn law and draw no plumes. Their strength is derived: it is the share of a standard stabilizer’s strength that gives the drone its turn acceleration.

When an [A/H-K Mk.1](../enemy-ai/ahk-mk-1/spec.md) is destroyed or permanently leaves the system, all its airborne drones disappear without detonating. Blast waves already expanding from its drones continue normally.

At detonation the drive cuts out. A white flash lights the full 180 u radius immediately, catching the sides of nearby hulls that face the blast. The flash is softer on the second simulation tick and then ends. Only radiation and contact with the expanding particle wave deal blast damage.

The blast sends green forked tracks across FX history, with pale tips on LFX. When the wave reaches a hull, sparks fly back towards the blast. Both effects use the [selected spark treatment shown in the carrier view](../../../../apps/web/src/content/lab/studies/drone-launcher-2026-11-25.mdx#powered-intercept).

## Scenarios

```gherkin
Feature: Drone Launcher

  Scenario: A launch pays its full cost and keeps the reserve
    Given the player’s only weapon is one ready launcher with weapons permission and an enemy in range
    And the carrier has no airborne drones
    When the launcher checks at 11.99 energy
    Then no drone launches, no energy is spent and no reload starts
    And the weapon energy emergency is active
    When the launcher checks at 12 energy
    Then the energy check clears the emergency at that balance
    And one drone launches, leaving exactly 10 energy

  Scenario: Four ready launchers share three airborne slots
    Given a carrier has four ready launchers, weapons permission, sufficient energy and no airborne drones
    When an enemy reaches the outer edge of launch range
    Then three drones launch immediately for a total of 6 energy
    And each firing mount begins its own 3 s reload
    And the fourth launcher cannot release another drone while all three are airborne

  Scenario: Powered flight arms the drone
    Given a drone has just left the rail
    When it coasts after ejection
    Then its fuse remains unarmed
    When its main drive first produces thrust
    Then the ion plume lights and the fuse arms

  Scenario: A drone burns up to its ceiling
    Given a powered drone at rest in open space, clear of gravity
    When it holds full forward thrust
    Then it starts accelerating at 618 u/s²
    And its acceleration tapers to zero as its speed reaches 362 u/s

  Scenario: Gravity carries a drone past its ceiling
    Given a powered drone flying at 362 u/s into a planet’s gravity well
    When gravity accelerates it along its course
    Then its speed rises above 362 u/s
    And its engine does not clip that speed

  Scenario: A coasting drone falls towards a planet
    Given a drone with its main drive off inside a planet’s gravity well
    When the simulation advances
    Then gravity accelerates it as it would a ship at the same position

  Scenario: A drone turns at full thrust
    Given a powered drone flying straight with no spin
    When it holds a turn command and full forward thrust
    Then its spin rises at 610°/s² and holds at 195°/s
    And its forward thrust stays at full strength throughout
    And no stabilizer plume appears

  Scenario: An enemy interrupts the return to the carrier
    Given a drone is returning to its carrier
    When an enemy enters pursuit range before the drone touches the carrier
    Then the drone immediately switches to pursuing the enemy even if its carrier is closer
    And touching the carrier during pursuit gives no energy refund

  Scenario: Only the carrier is within pursuit range
    Given the only enemy is beyond pursuit range and the surviving carrier is within pursuit range
    When the drone chooses whom to pursue
    Then it returns towards its carrier
    When the returning drone touches any part of the carrier's hull
    Then the drone disappears and the carrier recovers 2 energy once

  Scenario: Both ships are outside pursuit range
    Given the only enemy and the carrier are both beyond pursuit range
    When the drone chooses whom to pursue
    Then it drifts with its main drive off while its stabilizers settle its rotation
    When both ships move to exactly the pursuit range limit
    Then the drone still drifts with its main drive off

  Scenario: A drone warps across the system boundary
    Given an airborne drone approaches the same warp boundary used by ships
    When it crosses the boundary
    Then it emerges where a ship making the same crossing would emerge and continues flying with its velocity preserved
    And bodies between the departure and arrival points register no contact with the drone during the warp

  Scenario: Any enemy ship can trigger the armed fuse
    Given an armed drone is pursuing one enemy and its carrier is clear of the radiation radius
    When another enemy ship’s hull comes within 25 u of the drone
    Then the drone detonates

  Scenario: Terrain forces a detonation beside the carrier
    Given an armed drone is within 25 u of an enemy ship’s hull and its carrier is within the 35 u radiation radius
    When the drone closes on that hull
    Then it holds fire and keeps pursuing
    When it strikes a planet's surface or enters a sun's danger zone
    Then it detonates and every damageable body within 35 u, including its carrier, takes 30 radiation damage immediately

  Scenario: A moving hull crosses the expanding front
    Given a derelict is outside the radiation radius when the drone detonates
    And the particle wave starts at a radius of 14 u at detonation and expands linearly to 180 u over 44 simulation ticks at 60 Hz
    When its front reaches the moving derelict
    Then the derelict takes 3 damage even if no visible spark crosses it
    And each body the wave reaches takes this damage only once

  Scenario: Another drone is caught by an explosion
    Given a drone has all 4 health
    When only the wave of a detonation hits it
    Then it survives with 1 health
    When radiation from another detonation hits it
    Then it disappears without starting another explosion

  Scenario: The attack outlives the player’s carrier
    Given an airborne drone from the player’s carrier is pursuing an enemy
    When its carrier is destroyed
    Then the drone continues pursuit
    When its armed fuse comes within 25 u of the target hull
    Then the drone detonates
    And a surviving target caught by both radiation and wave takes 33 damage in total

  Scenario: A depleted Mk.1 leaves while a blast wave is expanding
    Given one of the Mk.1’s drones has detonated and its wave is approaching a derelict
    And the Mk.1 has two drones airborne and another carrier has one airborne
    When the depleted Mk.1 crosses the warp boundary and permanently leaves the system
    Then its two airborne drones disappear without detonating
    And the other carrier’s drone continues flying
    And the derelict takes 3 damage when the expanding wave reaches it
```
