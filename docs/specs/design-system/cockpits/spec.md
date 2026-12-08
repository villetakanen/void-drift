---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-08T07:01:49Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-08T07:24:04Z"
---

# Ship cockpits

## Context

A canopy marks the front and scale of a ship. ShipCAD and the game need the
same production artwork so a cockpit placed in the editor keeps its shape and
manufacturer character in flight. A shared master preserves that appearance
without making either consumer the source for the other.

## Blueprint

**Contract:** `packages/design-system/src/cockpits/index.ts`, `packages/design-system/src/cockpits/daehan.svg`, `packages/design-system/src/cockpits/aegis.svg`, `packages/design-system/src/cockpits/aegis-advance-mk2.svg`, `packages/design-system/src/cockpits/lhi.svg`

**Usage:** [/lab/ds/cockpits](../../../../packages/design-system-docs/src/content/cockpits.mdx)

### Architecture

The [Design system](../spec.md) owns the standalone SVG masters and the
framework-free TypeScript catalog and stamp API in
`packages/design-system/src/cockpits/`.
`@void-drift/design-system/cockpits` exports the catalog and stamp helper;
`@void-drift/design-system/cockpits/*.svg` exports the individual masters.
`@void-drift/design-system` is independent of `@void-drift/mode-a`,
`@void-drift/core` and Astro. Its cockpit exports also have no dependency on
Svelte. ShipCAD and game packages, including Mode A and future modes, consume
the SVGs and stamp data from these exports.
[ShipCAD](../../shipCAD/spec.md) offers the catalog masters, including
Aegis/Advance Mk.2. Catalog availability does not assign Mk.2 to a ship or
migrate any existing game cockpit.

Each catalog entry exposes its ID, display name, manufacturer, reference ships,
dimensions, `viewBox`, bow-up footprint geometry for bounds and hit-testing,
and raw SVG. The footprint includes the painted collar or perimeter, not the
empty `viewBox` margin. The stamp helper returns SVG `<defs>` and positioned
`<g>` markup. It scopes definition IDs and their references per instance so
multiple stamps, including copies of the same cockpit, can share one host SVG
on a ShipCAD stage or in an exported SVG master.

`@void-drift/design-system-docs` publishes the canonical MDX collection entry at
`/lab/ds/cockpits`. Its `defines` lists the SVG masters and catalog module, and
its `spec` links to this section (`#architecture`). The page explains what
cockpits are, their names and manufacturer visual rules, and how they sit on
ship bodies. It shows every master enlarged and at the [ship drawing guide’s
flight scale](../../../ship-drawing.md#character-and-construction), and shows
consumers such as ShipCAD how to import and place SVG stamps.

### Manufacturer cockpits

The masters use the [approved cockpit material language](../../factory/cockpit-materials/spec.md).
Angles below use the material reference’s `+x`-forward Canvas convention;
the bow-up masters preserve the appearance relative to the ship. Dimensions
are length × width in ship-body units, before the perimeter stroke.

| ID | Display name | Manufacturer | Reference ships | Geometry and material |
| --- | --- | --- | --- | --- |
| `daehan` | Daehan cockpit | Daehan | Scout | Round dome, `radius: 6`, with a lit gold-to-bronze collar, `collarRadius: 6.8`. Continuous green–space–gold gradient at −70° with dark radial edge roll-off. A crisp bowed dark reflection at −30° crosses both glass and collar. |
| `aegis` | Aegis cockpit | Aegis | XF-1 | Continuous visor in an elongated six-corner hexagon, 17 × 6, with no centre ridge. Continuous green–space–gold gradient at −79°; bowed blue reflection (`#427fe0`) at −39° and 32% opacity. Thin gold perimeter. |
| `aegis-advance-mk2` | Aegis/Advance Mk.2 | Aegis | None | Rounded, tapered continuous visor, 17 × 6. The [standalone Aegis/Advance Mk.2 master](../../../../packages/design-system/src/cockpits/aegis-advance-mk2.svg) defines its outline. Keeps the `aegis` gradient and bowed blue reflection, with the same thin gold stroke along its outline. |
| `lhi` | LHI cockpit | LHI | Wasp and Fiddler | Faceted two-pane canopy, 19.5 × 6, using the Wasp outline. Both panes use green–space–gold glass, with a darker right pane and a crisp centre ridge. Straight reflection edges change direction at the ridge; the right reflection shifts aft by 13% of canopy length. Thin gold perimeter, with no gold line on the ridge. |

Both Aegis visors and LHI use `#bba14e` for the gold perimeter, a 0.35-unit mitered
stroke. Non-manufacturer canopies remain ship-specific and black, outside the
catalog; this includes the Mark II Escort Frigate’s bridge windows.

### Constraints

- Each master is a valid, self-contained standalone SVG with prefixed `<defs>`
  IDs and a symmetric `viewBox` that leaves room for the collar or stroke
  without clipping.
- Masters use [ShipCAD’s bow-up stage](../../shipCAD/spec.md) convention:
  `-y` is forward, `+x` is starboard, and `(0, 0)` is the centre of the stamp.
  One SVG unit equals one ship-body local unit. A `+x`-forward renderer applies
  one quarter-turn to convert the stamp into its local axes.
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
    Given a host SVG with two Aegis stamps at different positions
    When I open it as a standalone SVG
    Then both visors keep their production size and bow-up orientation
    And each stamp resolves its gradient and clip references to its own definitions

  Scenario: Turn a Scout in flight
    Given a Daehan cockpit is placed on a Scout beneath its fittings
    When the ship turns
    Then the dome, collar and reflection turn together with the ship
    And the fittings remain above the cockpit

  Scenario: Inspect the manufacturer examples
    Given the cockpit documentation entry is published
    When I open /lab/ds/cockpits
    Then I can compare every catalog master, including both Aegis visors, at enlarged and flight scales
    And I can find the SVG stamp imports and the linked cockpit architecture contract
    And the Mark II Escort Frigate windows are not offered as a catalog stamp
```
