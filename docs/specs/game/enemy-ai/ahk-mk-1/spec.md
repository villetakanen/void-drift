---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-07T06:52:59+00:00"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-07T07:07:29Z"
---

# A/H-K Mk.1 pilot

## Context

The A/H-K Mk.1 must close on its encounter target to launch drones. Its
retreats give the player a predictable place to find it in a planetary
gravity well. The pilot follows the [shared enemy planning rules](../spec.md).

## Blueprint

At zero energy, the carrier leaves the system permanently at the warp boundary.
Departure takes precedence over either retreat.

While attacking, the pilot closes to launch range of its encounter target, the
player’s craft, when an airborne drone slot is free and its energy is above the
weapon reserve. It launches as the [Drone Launcher](../../drone-launcher/spec.md)
permits.
It keeps [Ion Point Defence](../../ion-point-defence/spec.md) enabled throughout
attack and retreat. The turret uses its ordinary targeting and firing rules.

| Condition | Pilot response |
| --- | --- |
| All airborne drone slots are occupied | Retreat to a planet’s gravity well. Stay in the well until all slots are free and the carrier can fund a full complement of launches, then rejoin the attack. |
| Positive energy falls to or below the [shared weapon reserve](../../parts/spec.md#weapon-operation) | Retreat to a planet’s gravity well for energy. This takes precedence even during a retreat for a full salvo. Stay in the well until energy reaches at least 30% of capacity, then rejoin the attack. |

## Scenarios

```gherkin
Feature: A/H-K Mk.1 pilot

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
