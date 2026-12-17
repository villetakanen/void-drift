---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-17T05:12:11Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-17T05:19:20Z"
---

# Derelicts

## Blueprint

### Context

Derelicts is the mode for shooting. [Derelicts](../../core/derelict/spec.md)
pour into the system fast, several at a time, with their debris, so the player
gets to shoot a great deal and to see what their weapons do. Nothing shoots
back. The only danger is the player's own flying: hitting a wreck, a piece, a
planet or the star, or running out of energy.

The situation is deliberately artificial: the derelicts are the whole point of
the mode. What the player takes from a run is the kills. The mode has no
score.

Derelicts is a mode of its own, as the [game contract](../spec.md) lists it.

### Architecture

- **Mode.** `FlightSettingsSchema` in
  `packages/mode-a/src/lib/schemas/flight.ts` names the mode.
  `packages/mode-a/src/lib/simulation.ts` runs it.
- **Arrivals.** `ENCOUNTER` in `packages/mode-a/src/lib/schemas/salvage.ts`
  holds this mode's arrival tuning, validated by its schema and separate from
  Survival's. It is runtime configuration.
- **Star.** `packages/mode-a/src/lib/yellow-star-family.ts` selects a yellow-family
  size from the run seed and derives the star's gravity, collection and damage
  fields. Core consumes those independent fields for flight physics and the
  shared star renderer supplies its appearance.
- **System.** Derelicts uses `packages/mode-a/src/lib/solar-system.ts` to
  generate its system. [Seeded Solar System](../world/systems/spec.md#generator-identity)
  defines generator identity and when generated systems match.
- **Screen.** `apps/web/src/components/FlightDeck.svelte` provides flight,
  pause, game over and the return.
- **Neighbours.**
  - The [derelict contract](../../core/derelict/spec.md) owns what a derelict,
    a piece and an energy cell are.
  - [Parts](../parts/spec.md) own weapons; [Controls](../controls/spec.md#automatic-weapons-command)
    owns the player weapons command.
  - [Survival](../survival/spec.md) owns the endings this mode shares.
  - The [Hangar](../hangar/spec.md) owns the launch, and the
    [active ship](../active-ship/spec.md) what is flown.
  - The [game contract](../spec.md) owns modes, return and ranking.

### Constraints

- **Entry.** Derelicts starts from the Hangar and flies the active ship in its
  fitting. Every launch gets a fresh seed and a generated system. The ship
  enters at a seed-selected point on the system edge, moving inward, with the
  shared [Survival arrival countdown](../survival/spec.md#constraints) before GO.
  The seed selects one yellow-family star size from 36–140 u for the whole run;
  its colour, gravity reach, collection reach and danger reach follow that size.
  The World HUD labels the star `G4`–`G14`, with the 70 u reference star labeled
  `G7`. The seed also selects the mercurial radius and sets the retained
  planets' starting orbital phase under the
  [Seeded Solar System contract](../world/systems/spec.md).
- **Nothing shoots back.** Nothing in the mode attacks the player. The ship is
  lost only through its own contact with something, or by running out of
  energy.
- **Arrivals.** Derelicts arrive on their own at the system edge, often and
  fast, so that several are usually in the system at once, at a steady rate
  that does not change as the run goes on. The first arrival attempt is at 3
  seconds after GO; later attempts are 2–7 seconds apart (4.5 seconds on
  average). Starting speeds range from 50 to 400 world units per second.
  With the same seed and effective encounter configuration, attempted arrival
  times and entry trajectories match regardless of player position or motion.
  The number present at once is limited; an arrival that finds the limit
  reached is skipped, with no backlog.
- **Flight.** The ship takes damage and spends energy on approach under
  ordinary flight rules. The [Survival endings](../survival/spec.md) end the run.
- **Results.** Derelicts is unranked and shows no score during flight or at
  game over. Game over states the time survived and the number of derelicts
  the player destroyed, as plain facts without points. The star or a planet destroying a
  wreck, expiry and exit do not count as player kills, even after player
  damage. Nothing from a run is saved, submitted or carried to a later run.
- **Pause and return.** Pause freezes the run; Resume continues it. Abort and
  game over return to the Hangar with the ship unchanged. There is no reset
  during a run, and a later launch starts fresh.

## Contract

### Definition of Done

- M1: The Hangar's Derelicts action flies the active ship in its fitting in
  a fresh seeded system.
- M2: Under `ENCOUNTER`, the same seed and effective encounter configuration
  reproduce attempted arrival times and entry trajectories at the system edge,
  independent of the player's position and motion.
- M3: The arrival rate does not change with elapsed time, and an arrival is
  skipped without backlog while the limit of derelicts present is reached.
- M4: Star contact, zero hull and zero energy each end the run with game
  over.
- M5: The mode shows no score in flight or at game over; game over states
  the time survived and the derelicts the player destroyed; nothing is
  submitted or stored.
- M6: Pause freezes arrivals and the run; Resume continues; Abort and game
  over return to the Hangar with the ship unchanged; no reset is offered.
- M7: Changing this mode's arrival configuration leaves Survival's
  unchanged, and the reverse.
- M8: The same seed reproduces the star size and fields when the effective
  generator rules and configuration and validated generation inputs match.
  With those conditions held fixed, different seeds can select different sizes.
  The star remains constant for the run.
- M9: Derelicts uses the [yellow-family star profile](../world/star/spec.md),
  including its appearance and size-linked gravity, collection and danger fields.

### Regression guardrails

- Derelicts stays a mode of its own, with its own arrival configuration.
- Nothing in Derelicts attacks the player.
- Derelicts has no score, and nothing in it reaches the leaderboard.
- No arrival is aimed at, or placed relative to, the player.
- A run changes nothing that outlasts it.

### Scenarios

```gherkin
Feature: Derelicts mode

  Scenario: Starting from the Hangar
    Given a fitted active ship
    When I start Derelicts from the Hangar
    Then I fly that ship in a fresh system
    And the seed selects one yellow-family star size and its associated fields
    And derelicts begin to arrive at the system edge

  Scenario: Star size follows the run seed
    Given two Derelicts runs with the same seed and effective generator rules and configuration
    And their validated generation inputs match
    When their systems are generated
    Then their star size, gravity, collection and danger fields match
    When the systems are generated with different seeds and all other generation conditions held fixed
    Then their selected sizes can differ across the 36–140 u range

  Scenario: Arrivals do not follow me
    Given two Derelicts runs with the same seed and effective encounter configuration
    When I fly them differently
    Then the attempted arrival times and entry trajectories match
    And each run admits arrivals only when its occupancy limit allows

  Scenario: The run can be lost
    Given a Derelicts run in progress
    When my hull or my energy reaches zero, or I touch the star
    Then the run ends with game over
    And it states my time and the derelicts I destroyed
    And no score is shown

  Scenario: Abort returns to the Hangar
    Given a Derelicts run in progress
    When I pause and abort
    Then I am back in the Hangar with my ship unchanged
    When I start Derelicts again
    Then the run starts fresh
```
