---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-17T14:03:45Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-17T14:10:05Z"
---

# Gravity field

## Context

Gravity gives open space terrain. A close pass can bend a ship onto a useful
path, but a slower or deeper approach can turn the same well into a trap.
Within a well, pilots can learn the pull by altitude: translating to a larger
surface preserves the pull at the same distance above it.

## Blueprint

### Architecture

Core owns the shared mass-well mechanics and radius profiles. The caller
selects the effective profile and configuration; [Mode A world](../../../game/world/spec.md)
owns that selection for Mode A. The [ranked Survival freeze](../../../game/survival/spec.md#constraints)
keeps its seasonal profile unchanged; the enlarged profile describes current world rules.

[Core physics](../../../../../packages/core/src/lib/physics/Physics.ts) defines
mass wells and applies their pull. The [star profile](../star/spec.md) supplies
the Sun's reference radius, well mass and star-specific cutoff. The
[system spec](../systems/spec.md) owns the generated roster and orbits.

### Constraints

- Gravity uses the selected mass well independently of velocity, ship mass and
  thrust. [Atmosphere and contact](../planets/spec.md) are separate
  effects; solar heat belongs to the [star spec](../star/spec.md).
- Range translation affects field sampling and boundaries only. Physical
  contact uses the actual body and ship geometry and retains its existing
  rules and responses.

The legacy numeric inputs are defined in [gravity tuning](../../../../../packages/mode-a/src/lib/tuning.json)
and validated by the [gravity schema](../../../../../packages/mode-a/src/lib/schemas/gravity.ts).

### Mercurial family mass

The Mercurial profile applies to every generated Mercurial, including the
innermost rock and all additional Mercurials even when the family repeats.
It also applies to [Practice Mercury](../../../game/test-flight/spec.md) and
both Mercurial specimens in Planet Inspector. Its reference mass, reference
radius and core fraction come from Mercurial tuning. The [Habitable spec](../planets/habitable/spec.md#scenarios)
owns that family's reference mass law.

## Scenarios

```gherkin
Feature: Gravity field

  Rule: A mass well pulls by altitude and cuts off at its translated reach

    Scenario Outline: Sample a mass well outside contact
      Given a star or planet with reference radius r, actual radius R, positive well mass M and positive effective cutoff c for that well
      And its selected falloff is <falloff>
      When gravity is sampled at actual centre distance d outside the body's gravity exclusion boundary
      Then its effective distance e is r + (d − R)
      And the reference reach L is where <pull> equals c
      And the actual reach is L + (R − r), measured from the centre
      And strictly inside that reach the well pulls toward its actual centre with magnitude <pull>
      And at or beyond that reach the well adds zero acceleration, with no fade

      Examples:
        | falloff                  | pull           |
        | inverse-square (default) | 1000 × M / e²  |
        | inverse                  | 10 × M / e     |

    Scenario: Compare a reference and an enlarged Mercury at equal altitude
      Given Mercury has reference radius 27u, actual radius 40.5u and well mass 870 under default tuning
      When gravity is sampled at 60.5u from the enlarged body's centre, clear of the ship's contact distance
      Then its pull is the same as the reference body's pull at 47u from its centre, 1000 × 870 / 47²
      And its actual reach is 13.5u farther from its centre than the reference reach

    Scenario: Cross a hard edge
      Given a ship clear of contact and all other wells
      When gravity is sampled just inside, exactly at, and just outside a well's actual reach
      Then the inside sample pulls inward by the configured mass law
      And at the other two samples the ship receives no gravity acceleration

    Scenario: Retune a well
      Given an eligible sample and unchanged body geometry and falloff
      When the cutoff is lowered or the well mass is doubled independently
      Then lowering the cutoff extends reach without changing pull at the sample
      And doubling the well mass doubles pull at the sample

    Scenario: Keep existing gravity exclusion boundaries
      Given a star and a planet with their actual body radii
      When gravity eligibility is checked for a ship or Derelicts salvage
      Then the star pull applies only strictly outside the star surface and strictly inside its actual well reach
      And the planet pull applies only strictly outside planet radius plus ship radius and strictly inside its actual well reach
      And the planet check uses zero ship radius for Derelicts salvage

    Scenario: Two fields overlap
      Given a ship outside the gravity exclusion boundaries and inside two wells
      When gravity is applied at each free-flight physics substep
      Then the ship receives the vector sum of the two pulls
      And the wells do not affect the planets' prescribed orbits

  Rule: Planet enlargement preserves reference mass laws

    Scenario: Prepare a planet under current world rules
      Given a planet with pre-scale reference radius r
      When the enlarged profile is applied
      Then its actual radius is 1.5 × r
      And its mass law is evaluated at r, equivalently actual radius divided by 1.5
      And a Habitable world's body and well masses follow the Habitable family law at that reference radius
      And a retained non-family planet uses well mass by identity, with Practice overrides where configured
      And a missing required identity mass is an error

    Scenario Outline: Prepare a Mercurial under default current tuning
      Given a Mercurial family body at reference radius <reference> within the valid 16–36u reference range
      When its body and well are prepared
      Then its actual radius is <actual> within the valid 24–54u actual range
      And body and well use the same mass M₀ × [f + (1 − f) × (<reference> / R₀)²]
      And default tuning uses M₀ = 870, R₀ = 27u and f = 0.75

      Examples:
        | reference | actual |
        | 16u       | 24u    |
        | 27u       | 40.5u  |
        | 36u       | 54u    |

    Scenario: Match the fixed Practice Mercury
      Given current world rules and a Mercurial specimen at Practice Mercury's 40.5u actual radius
      When both bodies use the same tuning and contact geometry
      Then they have the same mass, translated reach and planet-only pull
      And no identity mass override applies to either

  Rule: The reference Survival well supports both flybys and falls

    Scenario: A fast close pass bends and escapes
      Given the default Survival Sun under the unscaled reference profile, alone, and an unpowered ship outside its well
      And the ship approaches at 500u/s along a line offset 0.45 well reaches from the centre
      When it passes the Sun
      Then its path bends toward the Sun and leaves the well without contact

    Scenario: A ship falls into the Sun
      Given the same unscaled Survival Sun alone and an unpowered ship at rest at 0.9 well reaches
      When the ship falls inward
      Then contact ends the run with death cause STAR
```

