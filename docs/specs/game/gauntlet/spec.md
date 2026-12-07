---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-07T07:10:14Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-07T07:12:39Z"
---

# Gauntlet

## Context

Gauntlet gives players an alternate way to play and a place to practice combat
for [Survival](../survival/spec.md). Players take their Hangar build into a
scheduled encounter and fight to clear it.

## Blueprint

### Architecture

Encounter configuration sets the roster size and launch sequence. The
[roster settings](../../../../packages/mode-a/src/lib/simulation.ts#L170)
supply the schedule to the simulation, which owns the clock, issues arrivals,
resolves combat and determines the result.

Each opponent has a stable identity, private pilot, weapon and effect state,
and its own planning slot. The [enemy AI](../enemy-ai/spec.md) plans objectives
and recovery, and each ship’s pilot controls its movement. Zod schemas validate
actor identity, allegiance, lifecycle, result and profile data. Living pirates
appear in [flight contacts](../render/flight-contacts/spec.md).

### Launch and arrivals

Launching from the Hangar uses the selected player build and resets the clock,
roster and combat state. Every ship starts with full normal hull and energy.
The run seed selects the [solar system](../world/systems/spec.md), including
its yellow-family star, mercurial radius and retained planets’ starting orbital
phases. The [star profile](../world/star/spec.md) governs the size-dependent
appearance, fields and World HUD denomination.

The shared countdown shows `3`, `2`, `1`, then `FIGHT` in space purple.
The first simulation tick at `FIGHT` starts the encounter clock. Pause freezes
it. The simulation tracks issued arrivals independently of the living enemy
count. The run seed and arrival index determine each entry, with clearance
from all live bodies.

### Combat

Ordinary weapon range, obstruction, energy and readiness rules apply,
including during friendly fire. Actors cannot target themselves or take
damage after destruction. Ship contact uses shared collision circles and
[Gauntlet’s bounce and hull damage settings](../../../../packages/mode-a/src/lib/gauntlet.ts#L50)
for both ships.

Enemies can fire while approaching, including during the player’s
[arrival lock](../controls/spec.md#automatic-weapons-command). A reinforcement
leaves other actors’ firing eligibility and projectiles already in flight
unchanged.

### Encounter result

Gauntlet resolves all damage for the tick before ending the encounter. The
roster is cleared when the simulation has issued every scheduled arrival and
all opponents required for victory are defeated. The A/H-K Mk.1 is optional
for victory.

| At the end of the tick | Result |
| --- | --- |
| The player survives and the roster is cleared | Victory |
| The player dies on the tick that clears the roster | Mutual destruction |
| The player dies before the roster is cleared | Defeat |

Gauntlet awards no score and submits no leaderboard result. The player can
return to the Hangar from the [result screen](../game-over/spec.md).

## Scenarios

```gherkin
Feature: Gauntlet

  Scenario: An empty field before a reinforcement
    Given the player has destroyed every opponent in play and another arrival is scheduled
    When the player pauses before the arrival is due
    Then the encounter clock holds
    When active play resumes and reaches the deadline
    Then the scheduled opponent enters

  Scenario: The carrier survives the fight
    Given every scheduled opponent has entered and the A/H-K Mk.1 is still alive
    When the final opponent required for victory is destroyed and the player survives the tick
    Then the encounter ends in victory on that tick

  Scenario: A fatal hit as the roster clears
    Given every scheduled arrival has entered
    When the player and the last required opponent receive fatal damage in the same tick
    Then the encounter ends in mutual destruction

  Scenario: A fresh Hangar launch with the same seed
    Given a completed encounter and the same roster settings
    When the player launches again from the Hangar with the same seed
    Then the clock and combat state start fresh
    And each arrival index reproduces its identity and entry configuration
```
