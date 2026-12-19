---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-18T13:32:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-18T14:14:07Z"
---

# Survival

## Context

Survival offers ranked competition under fixed seasonal rules and unranked
play where the world rules can evolve without changing that competition.
[Playground](../playground/spec.md) owns the switch, catalog and ship tuning;
[Scores](../scores/spec.md) owns the ranked board and score persistence.

The pilot arrives in a star system and manages hull and energy. The star
provides energy, pulls the ship and can destroy it. Drifting derelicts offer
energy and scoring opportunities at the cost of weapon energy and collision
risk. A run ends when the ship is lost; its result includes the time survived
and, for a ranked run, its score.

## Blueprint

### Architecture

[`Simulation`](../../../../packages/mode-a/src/lib/simulation.ts) advances the run
in fixed steps and calculates resources, endings, time and score. Rendering
and effects display that state without changing it. The simulation exposes the total through `survivalScore`.

The [Core derelict contract](../../core/derelict/spec.md) governs wrecks,
shards and cells. Survival's [derelict configuration](../../../../packages/mode-a/src/lib/schemas/salvage.ts#L421)
sets its own arrival windows and occupancy. Ranked runs use
`RANKED_SURVIVAL_ENCOUNTER`. Unranked runs use `SURVIVAL_ENCOUNTER`, with its
longer repeat interval and salvage-group limit.

The hostile arrival configuration sets the first delay after GO, the
replacement delay range, the hostile roster and its selection odds. It is
part of the frozen ruleset for ranked Survival. Current world rules can use
the same hostile arrival configuration where it is unchanged.

For ranked runs, the flight screen, run complete and submission use the same
simulation score. With the same ruleset, run settings, seed and inputs, replay
reproduces that score.

### Constraints

- [Controls](../controls/spec.md#automatic-weapons-command) owns Weapons toggle
  availability by mode; [Game Screen](../game-screen/spec.md) owns the readout.

- **Seasonal ruleset.** [`CHALLENGE`](../../../../packages/mode-a/src/schemas/highscore.ts)
  names the client's frozen ranked ruleset: physics, world population and
  random sets, scoring, and sanctioned ships and parts. Changes that affect
  ranked play take effect only when a production release starts a new
  `CHALLENGE` with a new ruleset and board, subject only to the
  [one-time 0.7.5 exception](../scores/spec.md#constraints) owned by Scores.
- **A fresh system.** Every Survival launch gets a fresh seed for the system
  and ship entry point. Under the effective [Mode A world rules](../world/spec.md),
  the seed selects the star profile, generated planet sizes and starting orbital
  phases. No arrival is aimed at or placed relative to the player.
- **Arrival.** The ship arrives at the edge of the system, already moving
  inward at speed. The world is shown and held still for a 3, 2, 1 count, and
  GO releases play. Time, resources and score do not advance during the count;
  pause and a hidden page hold it. Controls held through an uninterrupted
  count apply at release. The [Game Screen coverage and recovery rules](../game-screen/spec.md#coverage-and-recovery)
  apply during arrival as during play; an interruption requires fresh input.
- **Two resources.** The ship has hull and energy. A run starts with both full.
  Energy follows the [ship's energy rules](../../core/ships/spec.md).
- **Hull loss.** Hull is lost to exposure close to the star, to collisions with
  planets, and to contact with derelicts and their pieces.
- **Endings.** A run ends on contact with the star, when hull reaches zero, or
  when energy reaches zero. When more than one applies in the same step, the
  cause is the first of these in that order. The run records its cause.
- **Time.** The run's time is gameplay time: it starts at zero and stops while paused and when the
  run ends. Its contribution to score uses whole gameplay seconds;
  partial seconds do not count.
- **Ranked derelicts.** The seed schedules the first attempt from GO and each
  subsequent attempt from the previous deadline. A living wreck occupies the
  single derelict slot even after shedding shards. Skip an occupied deadline
  and sample the next interval. Once the wreck leaves or breaks up, the next
  deadline can admit another even while shards, cells or a hostile remain.
  Entry paths are seeded independently of player movement.
- **Hostile arrivals.** The first hostile arrives after the configured delay
  from GO. Each admitted arrival uses the run seed and arrival index to select
  one hostile using the configured roster and odds.
- **Hostile slot.** An arriving or active hostile occupies one slot independently
  of derelicts. Destruction or permanent departure frees the slot and immediately
  starts a seeded delay from the configured replacement range. The run continues
  until the player dies.
- **Boundary crossing.** The armed [Scout](../../../../packages/mode-a/src/lib/gauntlet.ts#L218)
  flies under [Enemy AI](../enemy-ai/spec.md). It wraps at the system boundary
  like the player and retains its identity and slot. The
  [A/H-K Mk.1 pilot contract](../enemy-ai/ahk-mk-1/spec.md) defines when the
  carrier leaves permanently at the warp boundary.
- **Score.** Ranked Survival awards 1 point per whole gameplay second alive and
  20 per cell collected. A finishing blow earns 10 for an intact derelict, 2
  for a shard and 50 for either pirate (Scout or A/H-K Mk.1). Each body scores
  once when the player's weapon or ram deals the finishing damage. Hits, shard
  separation, destruction by another actor or the environment, expiry and
  permanent departure earn zero points. For a ranked run, the running score
  shows during flight and the final score on run complete, as the
  [game screen](../game-screen/spec.md) and [game over](../game-over/spec.md)
  state.
- **Same play contract.** The same ruleset selection applies from the title
  screen and the Hangar, regardless of which eligible ship launches.

## Scenarios

```gherkin
Feature: Survival

  Scenario: Arriving in a system
    Given I am ready to launch Survival
    When I start a Survival run
    Then my ship is at the edge of a fresh system, moving inward with full hull and energy
    And the world holds still for a count of 3, 2, 1
    And my time, resources and score do not change until GO

  Scenario Outline: A run ends
    Given a Survival run in progress
    When <event>
    Then the run ends with the cause <cause>
    And the time stops

    Examples:
      | event                    | cause |
      | my ship touches the star | STAR  |
      | my hull reaches zero     | HULL  |
      | my energy reaches zero   | POWER |

  Scenario: Collecting energy at a price
    Given my energy is low
    When I fly close to the star
    Then my ship collects energy
    And close enough to the star my hull is damaged

  Scenario: Ranked wreck occupancy
    Given a ranked Survival run reaches GO
    When the first configured derelict deadline arrives
    Then one derelict arrives
    When another deadline falls while that wreck is alive
    Then the arrival is skipped and the next seeded interval begins
    When the next deadline finds only shards, cells and a pirate
    Then one new intact derelict arrives alongside them

  Scenario: Seeded arrivals
    Given two ranked runs with the same seed
    When their players fly differently
    Then the attempted deadlines and entry paths agree
    And each run admits a wreck according to its own occupancy

  Scenario: Change ranked hostile arrival odds
    Given a ranked board with a fixed hostile arrival configuration
    When a production release starts a new challenge with different hostile selection odds
    Then ranked runs with the new odds count only on the new challenge's board
    And clients carrying the old ruleset still use the old odds and board

  Scenario: Replay recurring hostile arrivals
    Given a Survival run has reached GO
    When gameplay reaches the configured first hostile deadline
    Then one hostile selected from the configured roster and odds occupies the slot
    And no other hostile arrives while it occupies the slot
    When it is destroyed
    Then the slot stays empty until the seeded replacement delay has elapsed from destruction
    And one configured hostile arrives at that deadline
    And replaying with the same configuration, seed and inputs reproduces each hostile type and arrival time

  Scenario: A wrapping Scout keeps the hostile slot
    Given a living Scout occupies the hostile slot
    When it crosses the system boundary outward
    Then that same Scout wraps to the opposite side like the player
    And it remains active in the single hostile slot
    And crossing starts no replacement countdown
    When the longest configured replacement delay passes without its destruction
    Then that same Scout still occupies the slot with no replacement

  Scenario: A departing carrier frees the hostile slot
    Given an A/H-K Mk.1 occupies the hostile slot
    When the carrier permanently leaves at the warp boundary
    Then the hostile slot is immediately empty
    And the departure awards no points
    And the slot stays empty until the seeded replacement delay has elapsed from departure
    And one configured hostile arrives at that deadline

  Scenario: Ranked competition
    Given Playground is Off and my fitting is eligible for ranked play
    When I launch Survival from the title screen or Hangar
    Then the run is ranked and uses my client's frozen seasonal CHALLENGE ruleset
    And its seeded star remains in the seasonal G4–G14 yellow family
    And its running score and final score use the ranked Survival awards

  Scenario: Unranked play with Playground On
    Given Playground is On
    When I launch Survival from the title screen or Hangar
    Then the run is unranked and uses the current seeded procedural system, which can select a G or D star independently of the seasonal CHALLENGE ruleset
    And the run earns and displays no score
    When the run ends
    Then run complete shows the time survived and Unranked
    And it offers no Save Score action and no score is submitted

  Scenario: Whole gameplay seconds contribute to score
    Given a ranked Survival run with no scoring events except time alive
    When gameplay advances through a partial second and then a whole second
    Then the partial second adds no time points
    And the whole second contributes 1 point
    When I pause
    Then time and score stop advancing until Resume

  Scenario Outline: Credit the finishing blow once per destroyed body
    Given I am playing ranked Survival
    When a <cause> destroys a <body>
    Then that destruction adds exactly <points> points

    Examples:
      | cause         | body        | points |
      | player weapon | derelict    | 10     |
      | player ram    | shard       | 2      |
      | player weapon | Scout       | 50     |
      | player weapon | A/H-K Mk.1  | 50     |
      | pirate weapon | derelict    | 0      |
      | solar impact  | pirate      | 0      |

  Scenario: Salvage outcomes add up
    Given I have survived 12 whole seconds in ranked Survival
    When my shots hit and destroy one intact derelict and two of its shards
    And I collect its cell with no other scoring events
    Then my score is 46 including zero points for hits and shard separation

  Scenario: Controls held until GO
    Given a Survival arrival countdown
    When I hold thrust continuously through GO without interruption
    Then the world and resources stay frozen until GO
    And that thrust applies when play begins

  Scenario: Interrupted arrival clears input
    Given I hold thrust during a Survival arrival countdown
    When the run is paused, the page becomes hidden or the safe viewport becomes unsuitable
    Then the countdown freezes and held input clears under the shared screen rules
    When the screen is available and I resume
    Then the countdown continues from its held position
    And the ship receives no thrust at GO unless I press it again

  Scenario: Score comes from the simulation
    Given a ranked Survival run with known settings, seed and inputs
    When the run is replayed under the same ruleset with those settings, seed and inputs
    Then the score is the same
```
