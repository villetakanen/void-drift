---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-18T13:32:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-18T14:14:07Z"
---

# Standard Sun

## Context

A steady G Sun offers collectable energy inside its gravitational well. The
pilot trades income against the pull, exposure and terminal contact. White
dwarfs concentrate that trade into a compact well and a narrow safe charging
band; hotter members offer a greater yield for a deeper, hazardous pass. The
[white dwarfs study](../../../../../apps/web/src/content/lab/studies/white-dwarfs-2026-12-16.mdx)
records the design direction. The
[stellar characters study](../../../../../apps/web/src/content/lab/studies/stellar-characters-2026-11-11.mdx#03)
and the [Suns study](../../../../../apps/web/src/content/lab/studies/suns-2026-11-07.mdx)
record the design explorations; the [Suns closure](https://github.com/villetakanen/void-drift/blob/fdc1772fbefef0394a386086ffd0f4eeb2f71b3d/docs/loop-evidence/2026-11-07-suns-closure.md)
records acceptance, not production validation. The field profiles are gameplay
tuning, not claims of balance.

## Blueprint

### Architecture

- Core owns the shared Sun profiles and field sampling. [Mode A world](../../../game/world/spec.md)
  selects the profile and configuration for Mode A. The
  [ranked Survival freeze](../../../game/survival/spec.md#constraints) keeps its
  seasonal profile unchanged; the enlarged profile describes current world rules.
- [`solar.ts`](../../../../../packages/core/src/lib/solar.ts) owns the
  centre-distance energy field sampler. `EnergyFieldSchema` validates independent
  reach, shoulder, peak and outer fraction. `SUN_CONFIG.G` supplies the legacy
  radius-35 body and artwork.
- `solarCollectionRate` supplies stock `updatePower` and assembled
  `solarCharge`. `solarDamageRate` supplies `updateHull`. Star-specific field
  profiles take precedence over the legacy Sun fallback.
- `StarWorldHudIdentitySchema` validates the optional, nonblank star name and
  denomination as separate fields.
- `drawSunFields` is the shared world-anchored HUD renderer. Production
  `FlightDeck` and the Suns Lab live Wasp reference consume simulated effect
  rates. The historical `SunHudPreview` forces comparison states, not live play.

### Constraints

- All actual field boundaries are centre distances in world units.
  [Gravity field](../gravity-field/spec.md) governs mass-well pull and cutoff.
  Energy and exposure are separate from gravity, collision geometry and ship
  handling. Physical contact uses the actual surface with the existing contact
  rules and responses.
- Decorative artwork and pulses are independent of all field radii and rates.
- The [seeded system contract](../systems/spec.md#generator-identity)
  owns the conditions under which generated systems match. The [Practice preset](../../../game/test-flight/spec.md#constraints)
  owns use of the fixed G7 reference. [Render](../../../game/render/spec.md#scenarios)
  owns the white-dwarf optical composition.

## Scenarios

```gherkin
Feature: Standard Sun

  Rule: The reference G radius determines class, colour and field tuning

    Scenario: Generate a yellow-family size under current world rules
      Given the seeded yellow-family profile and effective configuration
      When a seed selects a continuous reference surface radius S in 36–140u
      Then actual surface radius R is 132u + ((S − 36u) / (140u − 36u)) × (132u × 140 / 78 − 132u)
      And the actual radius range runs from 132u to 132u × 140 / 78
      And the denomination is G followed by S in tens of world units rounded to the nearest integer, from G4 to G14
      And size-related warm colour uses S rather than R
      And the star draws its body on World, persistent corona on FX and outward rings on LFX

    Scenario: Prepare the fixed G7 reference
      Given the Practice preset under current world rules
      When its Sun is prepared with S = 70u
      Then its actual radius is about 166.3u and its fields follow the current yellow-family rules at that reference radius
      And the separate name Sun and denomination G7 produce the display label G7 Sun

    Scenario: Derive the reference fields from reference size
      Given a yellow-family Sun with reference radius S and s = S / 70u
      And L₀ is the reach for the configured reference Sun mass, cutoff and selected falloff (about 324u under default tuning)
      When its reference fields are prepared
      Then body and well mass are the configured reference Sun mass times s^2.9 (5250 × s^2.9 under default tuning)
      And the reference gravity reach at the configured cutoff is L₀ × s^1.45 for inverse-square falloff
      And the reference collection reach is L₀ × s and the reference hazard reach is 100u × s
      And both reference shoulders are 55u × s

    Scenario Outline: Translate yellow-family field limits and preserve rates
      Given a yellow-family Sun with reference radius S and actual radius R
      When the ship centre is <position> relative to the selected field's actual boundary
      Then the collection reach, hazard reach and both shoulders equal their respective reference distances plus R − S
      And the selected field's rate is <rate>

      Examples:
        | position                                       | rate                                       |
        | at or inside the collection shoulder           | 7.5 E/s per collector-equivalent           |
        | between the collection shoulder and edge       | linear from 7.5 to 0.75 E/s per equivalent  |
        | at the collection edge                         | 0.75 E/s per collector-equivalent          |
        | beyond the collection edge                     | zero collection                            |
        | at or inside the hazard shoulder               | 1.5 hull/s exposure                        |
        | between the hazard shoulder and edge           | linear from 1.5 to zero hull/s exposure    |
        | at or beyond the hazard edge                   | zero exposure                              |

  Rule: The DA7–DA1 white-dwarf family gets more massive and hotter as its radius shrinks

    Scenario Outline: Prepare a calibrated white-dwarf profile
      Given the white-dwarf anchor <denomination>
      When its body and fields are prepared
      Then it has star type D, white-dwarf appearance, denomination <denomination>, actual radius <radius> u, body and well mass <mass>, and temperature <temperature> K
      And the actual charging edge C and hazard edge H are the actual radius plus <chargeDepth> u and <hazardDepth> u respectively
      And the maximum safe collection at H is <safe> E/s per collector-equivalent
      And collection at C is 10% of that maximum, or <outer> E/s per collector-equivalent
      And the hazardous collection peak near the surface is <peak> E/s per collector-equivalent

      Examples:
        | denomination | radius | mass | temperature | chargeDepth | hazardDepth | safe | outer | peak |
        | DA7          | 159.7  | 3150 | 7500        | 200         | 150         | 5.5  | 0.55  | 7.5  |
        | DA2          | 123.3  | 5350 | 25000       | 220         | 185         | 9    | 0.9   | 12   |
        | DA1          | 99     | 7100 | 45000       | 240         | 220         | 11   | 1.1   | 15   |

    Scenario: Display named Sirius B
      Given the stamped Sirius B star
      When its World HUD label is drawn
      Then its separate DA2 denomination and Sirius B name produce the display label DA2 Sirius B

    Scenario: Cross a white dwarf's charging and hazard boundaries
      Given a ship outside contact flying inward toward a white dwarf
      When its centre is beyond C
      Then it receives no collection or exposure from the star
      When its centre reaches C and moves inward to H
      Then broadband collection, including ionizing radiation, rises toward its safe maximum at H
      And exposure is zero throughout that band, including at H
      When its centre moves inside H
      Then it collects energy and takes ionizing radiation damage simultaneously while damage is enabled
      And collection rises inward toward the hazardous peak
      And exposure increases inward from zero toward a peak ranging across the family from 1.5 hull/s at DA7 to 3.5 hull/s at DA1

  Rule: Current stellar gravity reaches farther without strengthening pull

    Scenario: Set the gravity cutoff for a current star
      Given a G or D star of reference radius S and actual radius R under current world rules, including the fixed Practice G7
      And Lb is its reference reach for its well mass and selected falloff at the configured cutoff
      When its fields are prepared
      Then its reference gravity reach is S + 1.4 × (Lb − S)
      And the cutoff for this star alone equals the shared mass-well pull at that reference distance under the selected falloff
      And the shared altitude law translates that reach by R − S to the actual surface, using the star's compact well for D
      And pull stays the same at every eligible point strictly inside the well defined by the configured cutoff
      And the gravity extension does not change the collection or hazard fields

    Scenario: Compare current G7 field boundaries under default tuning
      Given a G7 reference radius of 70u and its actual surface at about 166.3u
      When the field boundaries are prepared
      Then gravity extends about 355.7u above the surface instead of the configured-cutoff thickness of about 254.0u
      And the actual gravity edge is about 522.0u from the centre with a star-specific cutoff of about 28.98
      And the actual collection edge is about 420.3u, the hazard edge is about 196.3u and both shoulders are about 151.3u

    Scenario: Keep the seasonal yellow-family well in ranked Survival
      Given ranked Survival (Playground Off) selects the frozen seasonal profile
      When its yellow-family Sun is prepared
      Then gravity uses the seasonal configured cutoff and unscaled reference surface without the current-rules extension

  Rule: The legacy radius-35 Sun remains the fallback

    Scenario: Sample the legacy Sun profile
      Given the legacy radius-35 Sun without star-specific energy fields
      When its collection and exposure are sampled
      Then both rates stay at peak through 55u, 20u beyond its surface
      And collection falls linearly from 7.5 to 0.75 E/s per collector-equivalent at gravity reach, including that edge, then drops to zero
      And exposure falls linearly from 1.5 hull/s to zero at 100u and stays zero beyond it
      And gravity retains its exclusive cutoff

  Rule: Live field feedback reflects effects rather than artwork or net battery gain

    Scenario: Collect energy with or without a fitting
      Given a ship sampling positive solar collection
      When its gross incoming energy is calculated
      Then the ship has one inherent collector-equivalent without a fitting, unlock or slot
      And each fitted solar collector adds one collector-equivalent
      And capacity saturation wastes excess supply without reducing gross collection
      And normal stored-energy and depleted-propulsion feedback remains in place
      And life support draws 0.8 E/s and Light ion draws 1.75 E/s per fully firing physical engine
      And other engine-family draw, thrust and handling retain their own rules

    Scenario: Match the Sun field HUD to live effects
      Given the shared Sun field HUD at any zoom, stage scale or display density
      When it draws the gravity, solar and hazard boundaries
      Then gravity is dim Android green with 5/5 CSS px dashes
      And solar is dim solid Android green, with full brightness and 3.3% green fill while actual collection is positive, including at capacity or during net drain
      And hazard is dotted at 1/4 CSS px with round caps, amber at 60% opacity while inactive, and red with 11% red fill when Sun damage is applied
      And inactive green opacity is 35%, strokes are 1 CSS px, and dash dimensions stay in screen space
      And coincident visible outer boundaries draw solar 2 CSS px inward without changing physical fields

    Scenario: Preview independent HUD radii
      Given the shared HUD painter in a Lab proposal
      When it draws the Sun fields with optional hazard and gravity radius overrides
      Then it accepts the two overrides independently
      And omitted overrides preserve standard Sun geometry

    Scenario: Show no applied damage when hull damage is disabled
      Given effective flight rules that prevent hull damage, as in Practice
      When the ship enters the Sun's hazard field
      Then the HUD does not show applied damage

    Scenario: Display stored star identity
      Given a star with an optional name and a denomination initialized from its type and refined by the selected family profile
      When the World HUD draws its label
      Then the label starts with the denomination or type, followed by the name if present
      And the yellow-family label is screen-readable Android green just above and to the right of the actual surface
      And planet fallback names use the stored star name, or the denomination or type if unnamed, without parsing the label
```
