---
title: "Spec: Seeded Solar System"
status: draft
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-18T13:32:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-18T14:14:07Z"
---

# Seeded Solar System

## Context

Seeded generation varies the star and its surroundings while allowing replay
and comparison under matching generation conditions. White dwarfs keep the
seeded outer worlds without filling the narrow safe charging band. Placement uses actual body and field sizes: the arena must contain
the moving outer wells, not just the orbits or planet surfaces.

## Blueprint

[Core generation](../../../../../packages/core/src/world/solar-system.ts) owns
the live procedural layout and arena geometry. [Mode A world selection](../../../game/world/spec.md)
owns which rules or preset a flight uses, including frozen ranked Survival and
fixed Practice. The [Lab System instrument](../../../lab/system-instrument/spec.md)
previews live generation; [Planet Inspector](../../../lab/planet-inspector/spec.md)
selects its specimens separately.

### Generator identity

The same seed, effective generator rules and configuration, and validated
inputs (including the resolved center and warp radius) reproduce the full
system. Equal seeds alone do not require equal systems under different effective
rules or configuration. Versioned rules or configuration can express generator
identity. The [distant sky](../../../game/render/flight-sky/spec.md) selects its
own sightline from the seed independently of the generator rules, configuration
and center.

### Profile inputs

- The [star contract](../star/spec.md) owns the stellar size and field profiles.
  The profile supplies actual damage reach `H`, charging reach `C` and gravity
  reach `I`. Under current rules the actual `I` includes the
  [solar gravity extension](../star/spec.md#scenarios); `H`, `C` and planet
  wells do not.
- [Planets](../planets/spec.md) owns family identities, appearance and the
  1.5× body scale. The [gravity contract](../gravity-field/spec.md) preserves
  reference masses and pull at equal altitude. Placement uses the actual
  translated well reach, not a reach recomputed as if enlargement changed mass.
- [Habitable](../planets/habitable/spec.md) owns its radius sampling, materials,
  air and mass profile. A placement envelope includes the full configured air
  depth; for an airless Mercurial the envelope is the body alone.

### Placement geometry

All distances below are in world units. Orbits and the circular warp boundary
share the star's center. `A` is the effective warp radius, `1600 u` under current
flight rules. The wrap landing radius `A − 10` is distinct from the warp
boundary. A complete orbiting envelope or well of radius `X` at orbit radius
`D` stays strictly inside the boundary at every phase exactly when `D + X < A`.

`sample(lo, hi)` scales a dedicated uniform seeded draw in `[0, 1)` to the
specified interval. Equal bounds give the sole possible value; nonfinite or
inverted bounds are invalid. Inner slot eligibility uses the current G profile
for the seed, even when the actual star is D. Inner orbit sampling applies only
when those slots are placed in a G system. For the inner candidates, `R1`, `R2`
are body radii and `G1`, `G2` are well reaches:

```text
L = H + R1 + 1
U = C − R1 − 1
single inner orbit = sample(L, U)

minimum pair separation = max(R1 + G2, R2 + G1) + 1
outer pair orbit limit = min(C − R2 − 1, I − G2)
inner pair orbit limit = min(U, I − G1)
maximum pair separation = min(G1 + G2 − 0.000001, outer pair orbit limit − L)
pair eligible if the inner pair orbit limit is finite and at least L
              and maximum pair separation is at least minimum pair separation

if the pair is selected:
  d = sample(minimum pair separation, maximum pair separation)
  D1 = sample(L, min(inner pair orbit limit, outer pair orbit limit − d))
  D2 = D1 + d
```

For each outside slot `j`, `Ej` is body radius plus any air depth and `Wj` is
its well reach. Subscripts `a` and `b` refer to the first and second outside
slots, in outward order. `C` here is the actual star's charging edge:

```text
lo[j] = max(258 × 149.6 / 57.9, C + Ej + 1)
hi[j] = A − max(Wj, Ej) − 0.000001

one outside slot:  Da = sample(lo[a], hi[a])
two outside slots: spacing = max(Ea + Wb, Eb + Wa) + 1
                   Da = sample(lo[a], min(hi[a], hi[b] − spacing))
                   Db = sample(max(lo[b], Da + spacing), hi[b])
```

### Input validation

Parse generation inputs with `SolarSystemGenerationSchema` before use: integer
seed `1…2147483647` and finite center coordinates, defaulting to `(960, 540)`.
Reject undeclared input fields. The effective warp radius must be finite and
greater than the `10 u` wrap inset. Use validated gravity and atmosphere
configuration. Define any new external data contract in Zod before consumers
change.

## Scenarios

```gherkin
Feature: Seeded Solar System

  Rule: The generator preserves deterministic choices and circular motion

    Scenario: Reproduce a system or translate its center
      Given two requests with the same seed and effective rules and configuration
      When the generator runs with matching validated inputs
      Then star profiles, planets, masses, orbits and starting positions match
      And changing only the center translates the star, orbit centers and planet positions together

    Scenario: Draw a star family for current procedural generation
      Given a valid seed under current procedural rules without a stamped star
      When the generator selects the stellar family
      Then a deterministic seeded draw gives G and D equal 50% odds
      And that draw does not change the existing yellow-family profile or planet roster draws for that seed

    Scenario: Select the current yellow-family roster
      Given a valid seed and placeable current yellow-family profiles
      When the procedural generator determines the G roster for that seed
      Then it selects one inner Mercurial and adds a second only if the pair is eligible and its dedicated draw is below 0.5
      And an eligible pair has a 50% chance while an ineligible pair always leaves one inner Mercurial
      And each remaining slot outside charging independently draws Habitable or Mercurial with equal odds
      And with G as the actual star only the three selected planets enter the system

    Scenario Outline: Retain only the seeded outer slots for a white dwarf
      Given the current G roster for the same seed has <inner> inner Mercurials and <outer> outer planets
      When the generator builds a D system, whether the star is drawn or stamped
      Then it omits all <inner> inner slots without replacement, regardless of whether an inner body could fit around the dwarf
      And it retains the <outer> seeded outer slots in order with their seeded families, sizes and materials
      And their seeded orbits are placed against the actual D profile using the outside placement rules
      And there is no stellar orbital debris field

      Examples:
        | inner | outer |
        | 1     | 2     |
        | 2     | 1     |

    Scenario Outline: Populate all six ordered G layouts across seeds
      Given the seeded G selection yields <inner> inner Mercurials and outside slots <outside>
      When the generator places the selected roster
      Then the three planets appear in that order from the Sun outward

      Examples:
        | inner | outside                |
        | 1     | Mercurial, Mercurial   |
        | 1     | Mercurial, Habitable   |
        | 1     | Habitable, Mercurial   |
        | 1     | Habitable, Habitable   |
        | 2     | Mercurial              |
        | 2     | Habitable              |

    Scenario: Sample each planet and start its orbit
      Given a selected procedural layout
      When the generator prepares its planets
      Then the inner candidate radii use the uniform Mercurial sampler over 24…54 u with the system seed for the first and seed XOR 0x4f1bbcdc for the second
      And 54 u is a valid profile endpoint even though the draw excludes it
      And each outside slot uses its own derived seed for family radius and any Habitable materials, separate from its family-choice draw
      And orbit distances and any inner-pair separation use dedicated seeded draws without consuming the star, encounter or arrival streams
      And each starting angle is its configured base phase plus (seed mod 360) / 180 × π, with a separate seeded offset in [0, 2π) for each planet after the first
      And each planet starts at that angle on its final circular orbit
      And positive angular speed equals travel speed divided by orbit radius, using 4 u/s for Mercurials and 4 × 29.78 / 47.4 u/s for Habitable worlds
      And the planets receive contiguous HUD ordinals from 1 by increasing orbital radius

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

    Scenario: Sample a single inner orbit at the tightest current profile
      Given a G star with S = 36 u and an inner Mercurial radius of 54 u under default tuning
      When the generator places the single inner planet
      Then it samples between about 202.43 u and 207.65 u
      And the whole body clears both damage and charging boundaries by at least 1 u throughout the orbit

    Scenario: Place the selected inner pair
      Given a G system with an eligible pair and a seed that selects it
      When the generator samples the separation and then the inner orbit
      Then each whole body stays at least 1 u outside damage and inside charging at every phase
      And each complete well stays within the Sun's gravity sphere at every phase
      And each body stays at least 1 u outside the other planet's well
      And the wells overlap at closest approach without requiring common starting phases or overlap throughout the orbit

    Scenario: Place the planets outside charging
      Given one or two outside slots with fixed seeded families and sizes
      When the generator samples their orbits in outward order
      Then each full envelope stays at least 1 u beyond charging and no orbit is below the reference floor 258 × 149.6 / 57.9 u
      And the inner bodies are clear of the outside envelopes at every phase
      And when there are two outside planets the first orbit leaves room for the second at the required spacing
      And each outside envelope stays at least 1 u outside the other outside planet's well at every phase
      And the outside wells are not required to overlap or to stay separate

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

    Scenario: Fit the supported profiles in the current arena
      Given the default profiles and a warp radius of 1600 u
      When the generator places any supported G or D layout within the supported size ranges
      Then the full body envelopes and gravity wells stay strictly inside warp at every phase
      And the sampled upper bound for each outside orbit reserves its entire well and body envelope plus 0.000001 u

    Scenario: The arena cannot fit the selected outside layout
      Given a valid warp radius but no orbit interval that keeps an outside planet's full envelope and well inside warp at the required clearances
      When the generator attempts placement
      Then generation fails explicitly without returning a system
      And it does not reroll the layout, shrink a body, omit a planet or relax the clearances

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
        | an undeclared input field                |
        | a nonfinite warp radius                  |
        | a warp radius equal to the 10 u inset    |

    Scenario: Invalid placement profile
      Given a nonfinite orbit sampling bound, a nonpositive damage or charging reach, an invalid source placement profile or a missing required source body or gravity well
      When generation attempts to build the system
      Then it fails explicitly and returns no system

    Scenario Outline: Check the single inner interval at its limit
      Given otherwise valid G profiles and room for the selected outside planets
      And charging reach minus damage reach is <gap> twice the inner body radius plus 2 u
      When generation attempts placement
      Then <result>

      Examples:
        | gap        | result                                                               |
        | equal to   | the single inner orbit uses the sole radius with 1 u on either side  |
        | less than  | generation fails without shrinking or omitting the inner planet      |
```
