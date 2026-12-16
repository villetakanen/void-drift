---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-16T09:45:52Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-16T11:00:44Z"
---

# Derelict

## Context

Salvage trades a chance to replenish energy for the risk of flying close to a
wreck and its debris. Visible gaps let pilots judge where they can fly or shoot.

## Blueprint

Core supplies the shared simulation and drawing wherever derelicts appear.
Callers supply initial drift and spin. Core exposes destruction attribution and
a group identity shared by a wreck, its fragments and its cell. Drawing and
collision consume one material geometry definition.

[Survival](../../game/survival/spec.md) and [Derelicts](../../game/derelicts/spec.md)
own arrivals, slot occupancy, results and scoring.
[Parts](../../game/parts/spec.md) governs weapon fire and energy expenditure;
[Targeting](../../game/targeting/spec.md#architecture) governs discharge order;
the [gravity contract](../../game/world/gravity-field/spec.md#constraints) defines
well eligibility and pull; the [effects contract](../../game/render/effects/spec.md)
governs light and impact cues.

## Scenarios

```gherkin
Feature: Derelict

  Scenario: An intact wreck sheds material as damage accumulates
    Given an encounter ready to introduce a wreck
    When the wreck enters flight
    Then it is intact
    When cumulative damage crosses a shedding threshold without destroying the wreck
    Then only the still-attached fragments due at that threshold become separate, damageable bodies
    And at that same instant their material stops drawing and colliding as part of the parent
    And no cell is released
    When a released fragment clears the gap it opened and a shot travels entirely through that gap
    Then the shot misses the remaining wreck

  Scenario: Drawn material and collision agree
    Given any wreck or fragment in its current pose
    When a ship or shot passes through its bounds
    Then contact occurs exactly where the ship or shot intersects drawn material, not where it clears that material through a gap

  Scenario Outline: Resolve what ends a wreck
    Given an intact or partly shed wreck, whether or not the player has damaged it
    When <cause> ends the wreck
    Then its remaining material <outcome>
    And it releases <cells>
    And the result <attribution> attributed to the player
    And no previously released fragment is duplicated

    Examples:
      | cause                            | outcome                  | cells    | attribution |
      | a finishing player weapon hit    | separates once           | one cell | is          |
      | a player ram                     | separates once           | one cell | is          |
      | simultaneous lethal player hits  | separates once           | one cell | is          |
      | contact with the star            | separates once           | no cell  | is not      |
      | contact with a planet            | separates once           | no cell  | is not      |
      | any other non-player destruction | separates once           | no cell  | is not      |
      | expiry                           | vanishes without breakup | no cell  | is not      |
      | system exit                      | vanishes without breakup | no cell  | is not      |

  Scenario Outline: Resolve competing events within a step
    Given a swept rail hit or ram competes on the same body with star contact, planet contact, expiry or system exit
    When the hit or ram would occur <order> the competing event in the same step
    Then <winner> takes precedence for that body
    And if it ends the body, the other event has no effect on it

    Examples:
      | order               | winner                     |
      | earlier than        | the swept rail hit or ram  |
      | at the same time as | the competing event        |
      | later than          | the competing event        |

  Scenario: Wrecks drift and spin while released bodies move independently
    Given a wreck introduced with drift and spin, and released fragments and cells
    When flight advances without contacts or removals
    Then the wreck drifts and spins
    And released fragments and cells move independently of the wreck and each other

  Scenario: Eligible wells pull every kind of salvage body
    Given a wreck, fragment or cell of any mass
    When gravity acts on the body
    Then every eligible well contributes acceleration by the same pull law as for ships
    And ineligible wells contribute no acceleration

  Scenario: A star or planet destroys loose salvage on contact
    Given a fragment or cell
    When it touches the star or a planet
    Then the contact destroys it

  Scenario: A cell leaves play on expiry or exit
    Given a released energy cell
    When its lifetime expires or it exits the system
    Then the cell disappears

  Scenario: A fragment persists until destroyed
    Given a fragment in flight
    When time advances without its destruction
    Then the same fragment remains in play
    And at each edge crossing it wraps to the opposite side without changing velocity or heading

  Scenario: Ship contact with salvage deals damage once
    Given a ship and a wreck or a fragment with no ram immunity against that ship
    When the ship contacts that body
    Then the ship takes damage once for that contact
    And if the body is a fragment, the contact consumes it

  Scenario: Fragments from a ram spare the ramming ship until collective separation
    Given a ship is on course to ram a wreck
    When the ram releases fragments and the ramming ship overlaps them
    Then the ship takes wreck contact damage once and no fragment damage
    And none of the fragments from the ram are consumed by that ship's contact
    When the ship clears one fragment and touches it again while still overlapping another from the ram
    Then neither fragment damages the ship or is consumed by that contact
    When the ship clears all fragments from the ram at once and later touches one again
    Then that fragment damages the ship once and is consumed

  Scenario: Weapons do not affect a cell
    Given a free energy cell
    When weapon fire reaches it
    Then the cell is unaffected

  Scenario Outline: Collect a cell once, even at capacity
    Given a free energy cell and a ship with <headroom>
    When the ship touches the cell
    Then it gains <gain> once and the cell is consumed

    Examples:
      | headroom                          | gain                            |
      | room for all the cell's energy    | the cell's full energy          |
      | room for only part of that energy | enough energy to reach capacity |
      | no room below capacity            | no energy                       |

  Scenario: Pause holds salvage and its events
    Given wrecks, fragments and cells in flight, with salvage events already recorded
    When the flight is paused
    Then their state stays fixed, including poses, velocities and lifetimes
    And existing salvage events stay unchanged and no new ones occur

  Scenario: Replay reproduces salvage regardless of presentation
    Given the same seed, configuration, initial state and inputs
    When the encounter is replayed with or without drawing and effects
    Then motion, breakup and drops match
    And drawing and effects change neither damage, energy nor destruction attribution
```
