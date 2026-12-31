---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-31T18:45:55Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-31T18:48:59Z"
---

# Planets

## Context

Planets provide cover, local gravity for slingshots and terrain distinct from the
star and the background. The current scale makes planets larger beside ships
without using the larger radii to increase reference masses or field thickness.

## Blueprint

[Core Collisions](../../collisions/spec.md) governs physical contact and rebound.
Core contains the shared planet body, movement, gravity, contact, atmosphere,
appearances and HUD. [Mode A world](../../../game/world/spec.md) selects the
world profile and fixed Practice preset; the [Web spec](../../../web/spec.md)
defines the app shell. [Seeded Solar System](../systems/spec.md) specifies shared
generation, orbit placement and warp, including containment of the whole
outermost gravity well. The [gravity field](../gravity-field/spec.md) specifies
exact translated pull and hard edges at equal altitude, as well as summed pull.

The shared [world-body rendering contract](../../../game/render/world-bodies/spec.md)
defines pass order, screen sizing, prepared maps, sphere projection, light and
camera culling. Prepare and cache maps, cloud atlases and light stamps outside
the frame loop; draw prepared material or simple stock geometry without
per-frame noise generation. Production uses production maps, with provenance
beside authored assets, not study previews.

`PlanetWorldHudIdentitySchema` validates the optional display name and positive
full-system `systemPosition`. The planet body carries orbit centre, radius,
angular speed in radians per second and phase, plus body radius, mass, colour
and visual type. Identity strings remain separate from visual type. The stock
flat-disc palette is:

| Appearance | Type | Stock colour |
| --- | --- | --- |
| Brown, cratered rock | `rock` | `#8B7355` |
| Purple, swirling gas giant | `gas` | `#6B4C9A` |
| Blue water world | `ocean` | `#4A90C2` |
| Sandy, arid world | `desert` | `#C4A35A` |
| Pale blue frozen world | `ice` | `#A8D8E8` |
| Outer mineral rock | `outer-mercurial` | `#77736C` |
| [Habitable world](habitable/spec.md) | `habitable` | `#4A90C2` |

`AirSampleSchema` in [Core atmosphere](../../../../../packages/core/src/lib/physics/atmosphere.ts)
defines density, direction to the planet and velocity relative to its air. The
simulation computes the sample from world state, exposes the player's sample
each tick and can compute any other ship's the same way. Drawing reads the
sample without changing it. The [atmospheric heat cue](../../../game/render/fx.md#atmospheric-heat)
uses that sample. The inner and outer Mercurial appearances use the production
[mineral surface](../../../../../apps/web/public/planets/mercury-ground.png) and
[highlands map](../../../../../apps/web/public/planets/outer-mercurial-highlands.png),
respectively.

## Scenarios

```gherkin
Feature: Planets

  Rule: Current world scale enlarges planet surfaces without increasing reference masses

    Scenario: Build planets under the current profile
      Given a planet radius in the original equivalent scale
      When the current world profile builds that planet, whether fixed, generated or retained stock
      Then its body radius is 1.5 times the original equivalent radius
      And radius-dependent mass uses the original equivalent radius R / 1.5, where R is the current radius
      And reference masses and compressed size ratios are preserved
      And fixed orbit radii, generated orbit references and placement relationships, and travel speeds retain their own values and rules
      And gravity pull and cutoff at equal altitude follow the translated gravity profile
      And enlargement preserves each physical atmosphere's configured depth, 10u by default
      And The Cradle continues to use its configured Practice atmosphere tuning

    Scenario Outline: Inner and outer Mercurial bodies share one airless mass profile
      Given an inner or outer Mercurial specimen of radius <radius> under the current profile
      When the body and its well are prepared
      Then both use 870 × [0.75 + 0.25 × (R / 40.5)²], approximately <mass>
      And the body has no atmosphere or decorative ring
      And the 24–54u radius range applies to this family, not to all rock planets

      Examples:
        | radius | mass    |
        | 24u    | 728.88  |
        | 40.5u  | 870     |
        | 54u    | 1039.17 |

  Rule: Physical contact, gravity and air are separate effects

    Scenario: Orbit and gravity in free flight
      Given a planet on a configured circular orbit about its star
      And a ship passes tangentially inside the planet's well without contact
      When the simulation advances
      Then the planet follows its prescribed orbit at the configured speed
      And the planet's inverse-square pull curves the ship's path under the selected gravity profile
      And any eligible stellar and planetary pulls add as vectors

    Scenario: Contact at a planet surface
      Given a ship moving into a planet's surface
      When collision resolves
      Then the shared collision rules determine its motion relative to the moving surface
      And, where its flight rules allow hull loss, it takes the configured contact damage

    Scenario: Layout keeps bodies away from the star and spawn points
      Given a system configured with planets and spawn points
      When its layout is established
      Then planet bodies do not overlap the star or spawn points

    Scenario: A ship passes through moving air
      Given a planet with a physical atmosphere under the selected profile
      When any ship's collision circle overlaps the shell without touching the surface
      Then density rises linearly with penetration from 0 at the outer edge to 1 at the surface
      And each step multiplies velocity relative to the planet's air by exp(−k × density × dt) for tuned k
      And drag slows without turning that relative velocity, with deeper air slowing it more over equal simulated time
      And the ship shows the heat cue without atmospheric hull damage or stored temperature
      When the ship is outside every atmosphere
      Then air leaves its motion unchanged and the heat cue is absent

  Rule: Generated family members remain distinct bodies

    Scenario: Assign identity and motion in a procedural roster
      Given a current procedural system of three planets, with one or two inner Mercurials and each remaining outer slot independently selected as Habitable or Mercurial
      When the roster is placed and simulation advances
      Then every body has a distinct internal identity and full-system position even when families repeat
      And the innermost Mercurial has id moon, and additional Mercurials use outer-mercurial then outer-mercurial-2 in outward order
      And Habitable bodies use habitable then habitable-2 in outward order
      And each body moves independently on its own prescribed orbit from its own starting phase
      And each body carries its own gravity well, using its own radius and the shared family mass profile

  Rule: The World HUD uses full-system identity independently of material readiness

    Scenario: Name and number the retained system
      Given a final roster with named and unnamed planets
      When the system assigns planet positions after orbit setup
      Then positions increase with orbital radius, with source order breaking ties
      And named planets count in those positions but display only their names
      And an unnamed planet displays the star's name, or its denomination or type if the star is unnamed, followed by a full stop and the planet's position
      And filtering the roster does not renumber any planet

    Scenario: Show names in a mixed roster
      Given G7 Sun has Mercury, Venus, an unnamed planet and Mars in that order
      And a separate unnamed G11 star has an unnamed innermost planet
      When the World HUD draws each system's labels
      Then G7 Sun's planets read Mercury, Venus, Sun.3, Mars in order
      And the G11 star's innermost planet reads G11.1

    Scenario: Draw guides before bodies in every mode
      Given a retained planet with or without a prepared surface
      When the shared frame is drawn
      Then one full-system world-hud pass precedes the planet bodies
      And each planet has a faint orbit, moving gravity boundary and upright name, with 1 CSS px strokes and 14 CSS px text at every zoom
      And no planet has a separate decorative ring system
      And the body remains distinguishable from the background and star

  Rule: Core supplies reusable appearances for fixed and generated bodies

    Scenario: Select a Mercurial material
      Given a body using the inner Mercurial appearance or the distinct outer-mercurial type
      When the material is prepared and simulation time advances
      Then the inner appearance uses mercury-ground.png and the outer uses outer-mercurial-highlands.png from the Ancient Highlands prompt
      And the outer uses the complete 2:1 longitude-latitude map rather than a reprojection of one visible globe
      And both use the shared spherical painter and Sun-facing LFX light with an independent 31.3-second surface turn
      And neither material replaces the other or the appearances of other rock planets

    Scenario: Bind each body to its prepared appearance
      Given a retained roster that may repeat visual types
      When prepared appearances are bound to the roster
      Then each appearance binds to its body's unique full-system position, not its type, label or draw order
      And duplicate internal identities or duplicate full-system positions make binding fail explicitly
      And bodies of type outer-mercurial reuse the prepared highlands material regardless of their individual ids
      And each shared material draws with the target body's own position and extent, lit toward the star

    Scenario: Draw the Venus cloud appearance
      Given a body bound to the Venus material
      When the shared frame draws it
      Then cloudAtlas, SphericalSurface and CloudBodyPainter draw deterministic 02.3 B broad cloud regions in 02.6 B amber RGB (246, 195, 113)
      And the clouds turn right to left every 60 simulated seconds
      And World draws the provisional arc with its accepted angular extent and width 6.5% of the body radius, at least 0.65 stage pixels
      And LFX draws the same body's Sun-facing hard-light mask
      And the arc adds no collision, drag or damage region

    Scenario: Draw the Cradle atmosphere composition
      Given a body bound to the Cradle material and air
      When the shared frame draws it
      Then the load-prepared post-war Earth map turns every 93.9 simulated seconds
      And the load-prepared white Cirrus map uses density for opacity, with opaque cores, soft edges and clear openings onto the ground
      And the clouds turn twice as fast as the ground at a radius of body radius plus 2/5 of the air depth
      And World draws soft radial haze over the clouds from ground to air edge
      And World draws two narrow native blue arcs at the day-side air edge, peaking 20° from each tangent toward the star, independent of star colour
      And the shared body-light stamp at production values covers the cloud surface

    Scenario: Hold or fall back on any planet appearance
      Given a planet with a prepared map or a missing or failed material
      When the body is drawn
      Then a prepared appearance uses simulation ticks for surface turns and orbit, with the same picture at the same tick and view and no motion while paused
      And a missing or failed material uses the flat stock disc, amber for Venus and blue for The Cradle
      And fallback preserves physical contact, gravity, air where present and the World HUD

    Scenario: Inspect and share rock lighting
      Given the rock painter uses production defaults of 1.35 for incoming light and shadow intensity and neutral 5800 K light
      When Planet Inspector changes those parameters locally, with each intensity in the range 0–2
      Then incoming intensity scales only bright values above neutral 0.5 and shadow intensity only darkening below 0.5
      And inspection does not change production tuning
      And bodies with the same prepared tuple share a stamp turned toward the star by the Canvas transform
      And storage retains production defaults and active tuples, releasing a custom stamp with its last user
```
