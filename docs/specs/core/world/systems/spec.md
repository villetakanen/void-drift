---
title: "Spec: Seeded Solar System"
status: draft
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-17T12:16:20Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-17T12:24:54Z"
---

# Seeded Solar System

## Context

Seeded generation varies the G-class system while allowing replay and comparison
under matching generation conditions. Larger bodies keep their reference masses
and field profiles at equal altitude, while orbit placement uses the actual
body and field sizes. The arena must contain the moving outer well, not just
the orbit or the planet's surface.

## Blueprint

This contract defines shared generation and arena geometry for current world
rules. [Mode A world selection](../../../game/world/spec.md) owns which rules
or preset a flight uses, including frozen ranked Survival and fixed Practice.

### Generator identity

The same seed, effective generator rules and configuration, and validated
inputs (including the resolved center and warp radius) reproduce the full
system. Equal seeds alone do not require equal systems under different effective
rules or configuration. Versioned rules or configuration can express generator
identity. The [distant sky](../../../game/render/flight-sky/spec.md) selects its
own sightline from the seed independently of the generator rules, configuration
and center.

### Profile inputs

- The [star contract](../star/spec.md) owns the continuous yellow-family
  mapping from reference radius `S = 36…140 u` to surface radius
  `132…132 × 140 / 78 u` by linear interpolation. Star identity comes from `S`,
  not the enlarged radius. The star contract translates charge and damage
  boundaries by the surface radius delta.
- Every planet's body radius is `1.5 ×` its original equivalent radius,
  including seeded families and retained stock bodies. The Mercurial range is
  `24…54 u`, with Mercury's reference at `40.5 u` (originally `27 u`).
  Family mass uses the original equivalent radius; stock mass remains keyed
  by identity. The [gravity contract](../gravity-field/spec.md) translates
  pull and well edges by each body's radius delta, preserving the profile at
  equal altitude. Placement uses those translated reaches, not reaches
  recomputed from enlarged radii as if mass had changed.
- [Planets](../planets/spec.md) owns family identities and appearance.
  [Habitable](../planets/habitable/spec.md) owns
  its radius sampling, materials, atmosphere and mass profile. The generator
  uses the actual body radius plus the configured air depth for its envelope.

### Placement geometry

All distances below are in world units. Orbits and the circular warp boundary
share the star's center. `A` is the effective warp radius; `1600 u` is the
provisional current-rules reference, not a universal constant. The wrap landing
radius `A − 10` is distinct from the warp boundary. A complete orbiting envelope
of radius `X` at orbit radius `D` is strictly inside the boundary at every phase
exactly when `D + X < A`.

Use the star's actual damage reach `H`, charging reach `C` and gravity reach
`I`. `R1` and `R2` are the actual Mercurial radii, `G1` and `G2` their actual
well reaches, `EH` the Habitable body radius plus air depth, and `GH` its
actual well reach. Charging reach is not interchangeable with gravity reach.

```text
inner minimum = H + R1 + 1
inner maximum = C − R1 − 1
single inner orbit = clamp(258 × S / 70, inner minimum, inner maximum)

pair separation d = max(R1 + G2, R2 + G1) + 1
pair inner orbit D1 = inner minimum
pair outer orbit D2 = D1 + d
pair eligible if d < G1 + G2
             and D1 + G1 ≤ I and D2 + G2 ≤ I
             and D2 + R2 + 1 ≤ C

Habitable orbit DH = max(258 × 149.6 / 57.9,
                        C + EH + 1,
                        each preceding orbit + its body radius + EH + 1)
fallback outer orbit D3 = DH + GH + G2 − 0.10 × min(GH, G2)
```

With the current profiles, the inner interval is nonempty across both
continuous radius ranges: its narrowest span is about `5.22 u` at `S = 36 u`
and `R1 = 54 u`. In either branch, the preceding Mercurial bodies end at least
`1 u` inside charging, so `DH` is bounded above by the larger of the fixed
reference orbit and the maximum `C + EH + 1` (about `830.70 u`). Using that
bound with the maximum Habitable and outer Mercurial well reaches gives a
conservative bound of `1424 u` for `D3 + G2` even away from the endpoints.

### Input validation

Parse generation inputs with `SolarSystemGenerationSchema` before use: integer
seed `1…2147483647` and finite center coordinates, defaulting to `(960, 540)`.
Reject undeclared input fields. The effective warp radius must be finite and
greater than the `10 u` wrap inset. Define any new external data contract in
Zod before consumers change.

## Scenarios

```gherkin
Feature: Seeded Solar System

  Rule: The generator preserves deterministic choices and circular motion

    Scenario: Reproduce a system or translate its center
      Given two requests with the same seed and effective rules and configuration
      When the generator runs with matching validated inputs
      Then star profiles, planets, masses, orbits and starting positions match
      And changing only the center translates the star, orbit centers and planet positions together

    Scenario: Select the roster and starting phases
      Given the configured stock roster (SURVIVAL_CONFIG.PLANETS by default) and a valid generation seed
      When the generator builds the mandatory roster
      Then it replaces the innermost stock body with the inner Mercurial retaining identity moon
      And it selects the inner radius uniformly on its dedicated stream and the distinct outer-mercurial radius on the same sampler with seed XOR 0x4f1bbcdc
      And both radius endpoints are valid placement inputs even if the sampler excludes the upper endpoint
      And it replaces stock gas with exactly one Habitable world using its dedicated radius and material streams
      And existing star, phase, encounter and arrival streams do not change or consume shared random state
      And it adds (seed mod 360) / 180 × π to each retained starting phase without any new random offsets
      And initial positions use the final circular orbit radii
      And both Mercurials travel at 4 u/s and Habitable at the unrounded reference speed 4 × 29.78 / 47.4 u/s, each with positive angular speed equal to travel speed divided by orbit radius
      And retained stock bodies keep their configured orbits and speeds

    Scenario: A Mercurial matches the Mercury size reference
      Given a generated Mercurial at the actual radius 40.5 u
      When the generator prepares its gravity
      Then its body and well both use the shared profile at original equivalent radius 27 u, with mass 870 under current tuning
      And it matches the Mercury reference well reach under the same profiles, with no separate moon mass override

    Scenario: Reproduce the independently selected sky
      Given two generated sky selections with the same seed
      When both skies are shown at the same camera pose
      Then their dust contours and placement match

  Rule: Place complete bodies against actual field boundaries

    Scenario: Largest inner body around the smallest Sun
      Given S = 36 u and an inner Mercurial radius of 54 u
      When the generator selects the single inner orbit
      Then the reference orbit 258 × S / 70 clamps upward to about 202.43 u with the current profiles
      And the permitted interval extends to about 207.65 u
      And the whole body clears both field boundaries by at least 1 u throughout the orbit

    Scenario: The Sun fits two Mercurial gravity wells
      Given both complete Mercurial wells fit inside the Sun's gravity sphere at the prescribed pair orbits
      And the pair meets the separation and solar field conditions
      When the system is generated
      Then the inner and outer Mercurials take D1 and D2 and start at the same seeded phase
      And the whole bodies remain at least 1 u outside danger and inside charging
      And each body stays at least 1 u outside the other planet's gravity field and the fields intersect at closest approach
      And Habitable is third with its complete atmosphere at least 1 u outside charging and clear of both preceding bodies by at least 1 u

    Scenario: The Sun cannot fit the inner pair
      Given any pair eligibility condition fails
      When the system is generated
      Then the inner Mercurial keeps the clamped single orbit
      And Habitable is second with its complete atmosphere at least 1 u outside charging and clear of the inner body by at least 1 u
      And the same independently sized and weighted outer-mercurial takes D3
      And with the default stock roster it is the outermost planet at ordinal 3
      And its whole body stays outside charging with positive clearance from Habitable's air envelope at every phase
      And it starts at Habitable's angle and its well overlaps Habitable's by 10% of the smaller reach along the line of centers at closest approach, not at every phase

    Scenario: A stock orbit conflicts with the mandatory roster
      Given a stock planet whose swept body annulus is within 1 u of either Mercurial body or Habitable's air envelope
      When the generator prunes the roster
      Then it removes the stock planet and keeps all mandatory bodies
      And only clear stock orbits outward of Habitable may survive
      And all planets in the final roster, including retained custom stock, get contiguous HUD ordinals from 1 by increasing final orbital radius, using source order for ties

  Rule: The effective arena bounds placement and wrap

    Scenario Outline: Wrap relative to the effective arena
      Given a warp radius A of <radius> u and an object subject to antipodal wrap
      When the object's position crosses beyond the warp boundary
      Then it lands on the opposite radial bearing at <landing> u from the center with unchanged velocity
      And an object exactly at A does not wrap

      Examples:
        | radius | landing |
        | 1600   | 1590    |
        | 1500   | 1490    |

    Scenario Outline: The reference arena fits the supported extrema
      Given the default stock roster, the current profiles, a 1600 u warp radius, and S = <reference> u
      And both Mercurial bodies are 54 u and Habitable is at its maximum radius
      When the generator places the planets and their wells
      Then it selects the <branch> branch
      And the outermost planet's orbit radius plus its translated well reach is about <edge> u
      And the complete outer well, outer Mercurial body and Habitable air envelope stay strictly inside the warp boundary at every phase

      Examples:
        | reference | branch     | edge    |
        | 36        | fallback   | 1259.54 |
        | 140       | inner-pair | 1115.51 |

    Scenario: A valid arena is too small for the required placement
      Given a valid warp radius but the outer Mercurial body, Habitable air envelope or the outermost planet's complete well touches or crosses it at the prescribed orbit
      When the generator attempts placement
      Then generation fails explicitly without returning a system
      And it does not shrink a body, omit a mandatory planet or alter the prescribed orbit relationships to fit

  Rule: Reject invalid inputs and impossible geometry without returning a partial system

    Scenario Outline: Invalid generation input
      Given <input>
      When generation is requested
      Then validation rejects the request

      Examples:
        | input                                    |
        | a seed of 0                              |
        | a seed of 1.5                            |
        | a seed of 2147483648                     |
        | a nonfinite center coordinate            |
        | a nonfinite warp radius                  |
        | a warp radius equal to the 10 u inset    |

    Scenario: Invalid placement profile
      Given a nonfinite placement field, a nonpositive damage or charging reach, an invalid body radius or atmospheric depth, or a missing required stock body or mass
      When generation attempts to build the system
      Then it fails explicitly and returns no system

    Scenario: The fallback outer body would touch or overlap Habitable air
      Given the inner pair is ineligible and the fallback orbit D3 would put the outer Mercurial body in contact with or overlapping Habitable's air envelope at closest approach, including under tuned well reaches
      When the generator attempts fallback placement
      Then generation fails explicitly without returning a system
      And it does not shrink a body, omit a mandatory planet or alter the prescribed orbit relationships to obtain clearance

    Scenario: A profile cannot contain the inner planet
      Given charging reach minus danger reach is less than twice the body radius plus 2 u
      When generation attempts placement
      Then it fails explicitly without returning a system
      And it does not shrink, omit or unsafely place the mandatory planet
```
