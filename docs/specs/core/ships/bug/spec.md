---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-13T18:56:21Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-13T19:02:27Z"
---

# LHI Bug

## Context

The Bug is a two-slot integration craft for comparing engines on the same hull or isolating the effect of one additional part. Its stabilizers let it turn without firing the engine under comparison.

## Blueprint

### Architecture

- [Ships](../spec.md) defines the shared rules.
- [Bug chassis](../../../../../packages/core/src/ships/): `lhi-bug.ts`
- [Bug artwork](../../../../../packages/core/assets/ships/): `lhi-bug.svg`

### Constraints

The hull combines the Wasp's bow, full-size LHI canopy and unflared cockpit panels with a dark octagonal body and short stern.

The Bug has exactly two unlinked mounts: a required aft engine mount on the centreline and an optional mount beneath the octagon for a compatible weapon or support part, not an engine. The aft mount accepts any engine type, and its thrust axis passes through the flight pivot.

Two built-in stabilizer pairs steer and brake independently of the main engine. Each steering or braking burn fires one outlet from each pair on opposite sides and charges one pair's draw at the burn duty for the whole group.

The chassis responds to two directional inputs. Clockwise alone or counterclockwise alone commands only the corresponding turn. With both inputs active, the chassis commands the main engine and no turn. With neither active, it commands neither. In both cases the stabilizers brake any remaining spin.

## Scenarios

```gherkin
Feature: LHI Bug

  Scenario: Add one middle fitting
    Given a Bug with an aft engine and an empty middle mount
    When a compatible weapon is fitted
    Then the weapon sits beneath the octagon and the aft engine stays in place

  Scenario: Switch from turning to forward thrust
    Given a powered Bug at rest with a ready continuous main engine
    When it receives only the clockwise input
    Then the stabilizer outlets on opposite sides fire and the Bug rotates clockwise with its main nozzle idle
    When it receives both directional inputs while still spinning
    Then the main engine pushes forward while the stabilizers brake the spin
    And the braking burn uses one pair's energy draw at its burn duty
```
