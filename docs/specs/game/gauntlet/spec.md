---
generated:
  by: "openai-codex/gpt-6"
  at: "2026-12-12T18:38:32+00:00"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-12T18:40:03Z"
---

# Gauntlet

## Context

Gauntlet gives players an alternate way to play and a place to practice combat
for [Survival](../survival/spec.md). Players take their Hangar build into a
scheduled encounter and fight to clear it.

## Blueprint

### Architecture

Encounter configuration sets the roster size and launch sequence. The
[roster settings](../../../../packages/mode-a/src/lib/hostile-encounter.ts)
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
The run seed selects the [solar system](../../core/world/systems/spec.md), including
its yellow-family star, mercurial radius and retained planets’ starting orbital
phases. The [star profile](../../core/world/star/spec.md) governs the size-dependent
appearance, fields and World HUD denomination.

The shared countdown shows `3`, `2`, `1`, then `FIGHT` in space purple.
The first simulation tick at `FIGHT` starts the encounter clock and admits
one [A/H-K Mk.1](../enemy-ai/ahk-mk-1/spec.md). The seven Scouts follow one at a
time: the first Scout arrives one configured reinforcement interval after
`FIGHT`, and each remaining Scout arrives one interval after the previous
arrival. Pause freezes the encounter clock. The simulation tracks issued
arrivals independently of the living enemy count. The run seed and arrival
index determine each entry, with clearance from all live bodies.

### Combat

Ordinary weapon range, obstruction, energy and readiness rules apply,
including during friendly fire. Actors cannot target themselves or take
damage after destruction. Ship contact uses shared collision circles and
[Gauntlet’s bounce and hull damage settings](../../../../packages/mode-a/src/lib/gauntlet.ts#L50)
for both ships.

The player and enemies can fire on approach from the first tick at `FIGHT`
under the shared [combat and weapons command rules](../controls/spec.md#automatic-weapons-command).
A reinforcement can engage on its arrival tick and
leaves other actors’ firing eligibility and projectiles already in flight
unchanged.

### Encounter result

Gauntlet resolves all damage for the tick before ending the encounter. The
roster is cleared when the simulation has issued every scheduled arrival and
all seven Scouts are defeated, regardless of what destroys them. Destroying
the A/H-K Mk.1 does not contribute to clearing the roster.

| At the end of the tick | Result |
| --- | --- |
| The player survives and the roster is cleared | Victory |
| The player dies on the tick that clears the roster | Mutual destruction |
| The player dies before the roster is cleared | Defeat |

Each run starts with a count of zero Scouts destroyed by the player. Count
a Scout once, only if a player weapon or a ram involving the player deals
the finishing damage. Do not count enemy or environmental kills, even if
the player damaged the Scout earlier. The tally includes qualifying kills
on the final tick, excludes the A/H-K Mk.1, and does not determine the winner.

Gauntlet awards no score and submits no leaderboard result. The player can
return to the Hangar from the [result screen](../game-over/spec.md).

## Scenarios

```gherkin
Feature: Gauntlet

  Scenario: The carrier opens the encounter
    Given the Gauntlet countdown is running
    When FIGHT starts the encounter
    Then the A/H-K Mk.1 enters alone
    When one reinforcement interval elapses
    Then the first Scout enters even if the Mk.1 is still alive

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

  Scenario: Victory with fewer than seven player kills
    Given every scheduled arrival has entered and only one Scout remains
    And the player finished two Scouts, one with a weapon and one by ramming
    And enemy or environmental damage finished the other four Scouts
    And the player destroyed the A/H-K Mk.1
    When the star destroys the last Scout and the player survives the tick
    Then the encounter ends in victory
    And the result counts two Scouts destroyed by the player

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
