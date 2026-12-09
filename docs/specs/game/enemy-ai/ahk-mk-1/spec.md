---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-08T07:13:40Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-08T07:24:04Z"
---

# A/H-K Mk.1 pilot

## Context

The A/H-K Mk.1 attacks at standoff range. Drones let it threaten the player
without closing to use its defensive turret. Its retreats give the player a
predictable place to find it in a planetary gravity well. The pilot follows
the [shared enemy planning rules](../spec.md).

## Blueprint

The A/H-K Mk.1 is enemy-only. It has no player profile, is not a valid
player loadout or build-store entry, and never appears as the player’s ship
in a score record. The production
[chassis and fitting](../../../../../packages/mode-a/src/lib/schemas/loadout.ts)
(`AHK_CHASSIS` and `AHK_LOADOUT`),
[hull artwork](../../../../../packages/core/src/ships/ahk-mk1.ts) and
[mount geometry](../../../../../packages/mode-a/src/lib/build-renderer.ts)
define the craft this pilot flies.

At zero energy, the carrier leaves the system permanently at the warp boundary.
Departure takes precedence over either retreat.

While attacking, the pilot holds a standoff zone around its encounter target,
the player’s craft. The zone starts at the smallest whole-unit distance greater
than the carrier’s Ion Point Defence firing reach and extends through the
launcher’s launch range limit. It derives these edges from the
[weapon configuration](../../../../../packages/mode-a/src/lib/schemas/salvage.ts)
(`POINT_DEFENCE.reach` and `DRONE_LAUNCHER.range`). The pilot measures separation
directly from centre to centre and aims for the midpoint between the zone’s
edges. If the player moves inside the inner edge, the pilot opens the range
while staying in attack.

The carrier can launch from outside the player’s
[Light Ion Cannon](../../light-ion-cannon/spec.md) reach. It launches when an
airborne drone slot is free, its energy is above the weapon reserve and the
[Drone Launcher](../../drone-launcher/spec.md) permits.

The pilot does not close to bring the turret into range. It keeps
[Ion Point Defence](../../ion-point-defence/spec.md) enabled throughout attack
and retreat. The turret uses its ordinary targeting and firing rules.

| Condition | Pilot response |
| --- | --- |
| All airborne drone slots are occupied | Retreat to a planet’s gravity well. Stay in the well until all slots are free and the carrier can fund a full complement of launches, then rejoin the attack. |
| Positive energy falls to or below the [shared weapon reserve](../../parts/spec.md#weapon-operation) | Retreat to a planet’s gravity well for energy. This takes precedence even during a retreat for a full salvo. Stay in the well until energy reaches at least 30% of capacity, then rejoin the attack. |

## Scenarios

```gherkin
Feature: A/H-K Mk.1 pilot

  Scenario: The player closes inside the standoff zone
    Given the carrier is attacking with a free airborne drone slot and energy above the weapon reserve
    When the player moves inside the zone’s inner edge
    Then the carrier opens the distance towards the midpoint of the zone while staying in attack

  Scenario: Launch beyond the player’s cannon reach
    Given the carrier is attacking within the standoff zone but outside the player’s Light Ion Cannon reach
    When the launcher is ready and the ordinary launch conditions are met
    Then the carrier launches without closing to cannon reach

  Scenario: Energy reaches the reserve on the way to the well
    Given the carrier is retreating because all its drones were airborne
    When its energy reaches the weapon reserve before it enters the well
    And it later has the slots and energy for a full salvo while still below the recovery threshold
    Then it stays in the well
    When its energy reaches the recovery threshold
    Then it returns to attack its encounter target

  Scenario: A depleted carrier crosses the warp boundary
    Given the carrier reached zero energy during a retreat
    When it crosses the warp boundary
    Then it leaves play permanently instead of reappearing across the system

  Scenario: Point defence during recharge
    Given the carrier is recharging in a planetary well
    When its turret has an eligible firing solution and can pay for the shot
    Then the turret fires during recovery
```
