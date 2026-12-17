---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-17T05:09:14Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-17T05:19:20Z"
---

# Standard Sun

## Blueprint

### Context

A steady G Sun offers collectable energy inside its gravitational well. The
pilot trades income against the pull, exposure and terminal contact. Other
stellar families and further Sun effect design are deferred. The accepted
[study](../../../../../apps/web/src/content/lab/studies/suns-2026-11-07.mdx)
retains experiments; the [closure](https://github.com/villetakanen/void-drift/blob/fdc1772fbefef0394a386086ffd0f4eeb2f71b3d/docs/loop-evidence/2026-11-07-suns-closure.md)
records acceptance, not production validation.

#### Yellow-family gameplay profile

The [stellar-characters study](../../../../../apps/web/src/content/lab/studies/stellar-characters-2026-11-11.mdx#03)
closed accepted on 11 November 2026. Its final yellow-family reference has
surface radii 36–140 u, reference radius 70, size-related warm colour, a World
body, persistent FX corona and outward rings on LFX. With `s = radius / 70`,
hazard reach is `100s`, collection reach is `R₀s` and gravity reach is
`R₀s^1.45`, where `R₀` is the existing reference gravity reach (about 324 u).
These are centre-distance boundaries; enlarged surfaces do not move them
outward. The current inverse-square law gives mass `5250s^2.9`.

When the effective world rules and configuration use the seeded yellow-family
profile, the seed deterministically selects a surface radius on the continuous
36–140 u range. The star applies the appearance and field relationships above
using the effective configuration. The field profiles are gameplay tuning, not
claims of balance. See [Seeded Solar System](../systems/spec.md#generator-identity)
for the conditions under which generated systems match. The shared
[DS game field backdrop](../../../design-system/game-field-backdrop/spec.md)
uses these seeded radius and appearance rules in its own separate generated
system, without using or changing any active game's star or state.

The fixed G7 reference uses a 70 u surface radius and the yellow-family
reference fields. [Practice](../../test-flight/spec.md#constraints) defines the
preset that uses this reference. Low-yield stars and other stellar natures are
outside this contract.

The World HUD places the yellow-family denomination (`G4`–`G14`) just above
and to the right of the star surface. The integer is the surface radius in tens
of world units, rounded to the nearest class; radius 70 is G7 and radius 140 is
G14. The label uses the World HUD's Android green and remains screen-readable
as the camera zooms.

World HUD identity stores a star's optional name separately from its
denomination. `StarWorldHudIdentitySchema` validates these optional nonblank
fields. A denomination is initialized from the star type and may be made more
specific by the effective family profile. The display label puts the
denomination (or type) first, then the name if present. The fixed G7 reference
stores name `Sun` and denomination `G7`, and displays `G7 Sun`. Planet fallback
names use the stored star name when present, otherwise its denomination or
type; they never parse a display label.

### Architecture

- `SUN_CONFIG.G` supplies the legacy radius-35 body and artwork.
- `packages/core/src/lib/solar.ts` owns centre-distance field profiles.
  `EnergyFieldSchema` validates independent reach, shoulder, peak and outer
  fraction. `solarField` uses a star-specific collection profile when present;
  otherwise it retains the legacy gravity-reach behavior.
- `solarCollectionRate` supplies both stock `updatePower` and assembled
  `solarCharge`. Every ship has one inherent collector-equivalent; each fitted
  solar collector adds one. No fitting, unlock or slot is needed for the baseline.
- `solarDamageRate` supplies `updateHull`. A star-specific damage profile
  overrides the legacy Sun profile when present. Terminal contact and ship
  collision geometry remain unchanged.
- `drawSunFields` is the shared world-anchored HUD renderer. The production
  `FlightDeck` and Suns Lab live Wasp reference consume simulation effect rates.
  The historical `SunHudPreview` forces comparison states and is not live play.
- [Gravity](../gravity-field/spec.md) retains its force, mass, reach and cutoff.
  There is no new gravity or friction tuning.

### Constraints

- Star-field distances are measured from the star's centre in world units.
- Enlarged surfaces leave the generated centre-distance field boundaries unchanged.
- Collection and damage changes follow the selected family profile; they do not change gravity or collision geometry.

## Contract

### Definition of Done

The legacy radius-35 Sun profile keeps the following rates and boundaries:

| Quantity                          | Through radius 55 | Beyond the shoulder                 | Outside reach |
| --------------------------------- | ----------------- | ----------------------------------- | ------------- |
| Collection / collector-equivalent | 7.5 E/s           | Linear to 0.75 E/s at gravity reach | Zero          |
| Exposure                          | 1.5 hull/s        | Linear to zero at radius 100        | Zero          |

The shoulder extends 20 u beyond the radius-35 surface. The exact collection
boundary includes its 0.75 E/s edge; gravity retains its existing exclusive cutoff.
Capacity saturation wastes supply. Collection is gross incoming energy, not net
battery gain. Stored energy and depleted propulsion retain production feedback.
Life support is 0.8 E/s; Light ion is 1.75 E/s per fully firing physical engine.
Other engine-family draw, thrust, handling and collisions remain unchanged.

#### HUD

- Gravity: dim Android green, dashed 5/5 CSS px.
- Solar: dim solid Android green; full brightness and 3.3% green fill while
  actual collection is positive, including at capacity and during net drain.
- Hazard: dotted 1/4 CSS px, round caps, amber at 60% opacity while inactive;
  red with 11% red fill when Sun damage is actually applied.
- Inactive green opacity is 35%. Every stroke is 1 CSS px at every zoom, stage
  scale and display density. Dash dimensions also remain in screen space.
- Coincident visible outer boundaries draw solar 2 CSS px inward. Neither
  physical field changes reach. Artwork and decorative pulses are separate.
- The shared HUD painter accepts optional independent hazard and gravity radii
  for Lab proposals; omitted overrides preserve the standard Sun geometry.
- When the effective flight rules prevent hull damage, as in
  [Practice](../../test-flight/spec.md#constraints), the HUD does not show
  applied damage.

### Regression guardrails

- Collection and damage retain the existing gravity, collision and ship handling rules.
- Decorative artwork never changes the field radii or the effect rates.
- The DS game field backdrop follows the shared seeded radius and appearance
  rules in a separate generated system.

### Scenarios

```gherkin
Scenario: Apply the effective Sun profile
  Given a Sun using the yellow-family profile and a ship collecting energy or taking exposure
  When the ship is at the surface, shoulder, exact field edge or beyond the field
  Then collection and exposure follow the selected profile
  And gravity and collision behavior retain their existing rules

Scenario: Match the Sun field HUD to live effects
  Given the shared Sun field HUD at any camera scale or display density
  When collection or damage becomes active
  Then the field strokes and fills show the corresponding live state
  And the display geometry remains screen-readable

Scenario: Keep the decorative Sun separate from a run
  Given an active run and the shared DS game field backdrop
  When the backdrop presents a generated Sun
  Then its Sun follows the shared seeded yellow-family radius and appearance rules
  And the active run's Sun, fields and simulation remain unchanged
```
