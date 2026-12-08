---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-08T10:10:32Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-08T10:20:30Z"
---

# Ship cockpits

## Context

A canopy marks the front and scale of a ship. Consistent shape and material
make a manufacturer's cockpit recognizable in the editor and in flight. The
cockpit-language page shows the same standalone artwork that ShipCAD places.

## Blueprint

**Contract:** `packages/design-system/src/cockpits/index.ts`

**Usage:** [/lab/ds/cockpits](../../../../packages/design-system-docs/src/content/cockpits.mdx)

### Architecture

For [Core ship artwork](../../core/ships/spec.md#architecture) used by both
[ShipCAD](../../shipCAD/spec.md) and `/lab/ds/cockpits`, the two consumers import
the same standalone SVG master from Core. Other catalog masters can remain in
the [Design System](../spec.md).

The docs app (`packages/design-system-docs`) is separate from the Design System
runtime. Core uses the runtime's Canvas API; the runtime does not import Core
and remains independent of Mode A and Astro. Its TypeScript catalog and stamp
API are framework-free and do not depend on Svelte.

ShipCAD offers the catalog masters, including Aegis/Advance Mk.2. Catalog
availability does not assign Mk.2 to a ship or migrate any existing game cockpit.

Each catalog entry exposes its ID, display name, manufacturer, reference ships,
dimensions, `viewBox`, bow-up footprint geometry for bounds and hit-testing,
and raw SVG. The footprint includes the painted collar or perimeter, not the
empty `viewBox` margin. The stamp helper returns SVG `<defs>` and positioned
`<g>` markup. It scopes definition IDs and their references per instance so
multiple instances, including copies of the same cockpit, can share one host
SVG on a ShipCAD stage or in an exported SVG master.

`@void-drift/design-system-docs` publishes the canonical MDX collection entry at
`/lab/ds/cockpits`. Its `defines` names the cockpit catalog and stamp API, and
its `spec` links to this section (`#architecture`). The page explains what
cockpits are, their names and manufacturer visual rules, and how they sit on
ship bodies. It shows every master enlarged and at the [ship drawing guide’s
flight scale](../../../ship-drawing.md#character-and-construction), and shows
how to import and place the cockpit SVGs.

### Manufacturer cockpits

The masters use the [approved cockpit material language](../../factory/cockpit-materials/spec.md).
Angles below use the material reference’s `+x`-forward Canvas convention;
the bow-up masters preserve the appearance relative to the ship. Dimensions
are length × width in ship-body units, before the perimeter stroke. The catalog
provides the display name for each ID.

| ID | Manufacturer | Reference ships | Geometry and material |
| --- | --- | --- | --- |
| `daehan` | Daehan | Scout | Round dome, `radius: 6`, with a lit gold-to-bronze collar, `collarRadius: 6.8`. Continuous green–space–gold gradient at −70° with dark radial edge roll-off. A crisp bowed dark reflection at −30° crosses both glass and collar. |
| `aegis` | Aegis | XF-1 | Continuous visor in an elongated six-corner hexagon, 17 × 6, with no centre ridge. Continuous green–space–gold gradient at −79°; bowed blue reflection (`#427fe0`) at −39° and 32% opacity. Thin gold perimeter. |
| `aegis-advance-mk2` | Aegis | None | Rounded, tapered continuous visor, 17 × 6. The [standalone Aegis/Advance Mk.2 master](../../../../packages/design-system/src/cockpits/aegis-advance-mk2.svg) defines its outline. Keeps the `aegis` gradient and bowed blue reflection, with the same thin gold stroke along its outline. |
| `lhi` | LHI | Wasp and Fiddler | Faceted two-pane canopy, 19.5 × 6, using the Wasp outline. Both panes use green–space–gold glass, with a darker right pane and a crisp centre ridge. Straight reflection edges change direction at the ridge; the right reflection shifts aft by 13% of canopy length. Thin gold perimeter, with no gold line on the ridge. |

Both Aegis visors and LHI use `#bba14e` for the gold perimeter, a 0.35-unit mitered
stroke. Non-manufacturer canopies remain ship-specific and black, outside the
catalog; this includes the Mark II Escort Frigate’s bridge windows.

### Constraints

- Each master is a valid, self-contained standalone SVG with prefixed `<defs>`
  IDs and a symmetric `viewBox` that leaves room for the collar or stroke
  without clipping.
- Masters use [ShipCAD’s bow-up stage](../../shipCAD/spec.md) convention:
  `-y` is forward, `+x` is starboard, and the master is centred at the placement
  point `(0, 0)`. One SVG unit equals one ship-body local unit. To place a
  master in `+x`-forward axes, apply one quarter-turn.
- A cockpit is a distinct object, drawn above flat-fill ship body planes and
  beneath fittings such as engines, weapons and equipment. Approved
  manufacturer glass and its defined frame are the only cockpit exception to
  the flat-fill rule; the treatment does not extend to other chassis planes
  or fittings.
- Consumers place a cockpit by position at its fixed production size and
  orientation, without arbitrary scaling or rotation. In flight the artwork
  rotates with the ship and does not track world lighting.

## Scenarios

```gherkin
Feature: Ship cockpits

  Scenario: Place the same cockpit twice
    Given a ShipCAD host SVG with two Aegis cockpit stamps at different positions
    When I open it as a standalone SVG
    Then both visors keep their production size and bow-up orientation
    And each visor's gradient and clip references resolve to the definitions for that instance

  Scenario: Turn a Scout in flight
    Given a Daehan cockpit is placed on a Scout beneath its fittings
    When the ship turns
    Then the dome, collar and reflection turn together with the ship
    And the fittings remain above the cockpit

  Scenario: Inspect the manufacturer examples
    Given the cockpit documentation entry is published
    When I open /lab/ds/cockpits
    Then I can compare every catalog master, including both Aegis visors, at enlarged and flight scales
    And I can find the cockpit SVG imports and the linked cockpit architecture contract
    And the Mark II Escort Frigate windows are not offered as a catalog cockpit
```
