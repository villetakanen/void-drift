---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-09T06:33:56Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-09T06:37:00Z"
---

# Ship cockpits

## Context

A canopy marks the front and scale of a ship. Consistent shape and material
make a manufacturer's cockpit recognizable in the editor and in flight. The
cockpit-language page shows the same standalone artwork that ShipCAD places.

## Blueprint

**Contract:** `packages/design-system/src/cockpits/index.ts`

**Usage:** [/lab/ds/game-art/cockpits](../../../../packages/design-system-docs/src/content/game-art/cockpits.mdx)

### Architecture

For [Core ship artwork](../../core/ships/spec.md#architecture) used by both
[ShipCAD](../../shipCAD/spec.md) and `/lab/ds/game-art/cockpits`, the two consumers import
the same standalone SVG master from Core. Other catalog masters can remain in
the [Design System](../spec.md).

The docs app (`packages/design-system-docs`) is separate from the Design System
runtime. Core uses the runtime's Canvas API; the runtime does not import Core
and remains independent of Mode A and Astro. Its TypeScript catalog and stamp
API are framework-free and do not depend on Svelte.

ShipCAD offers the catalog masters. Neither catalog availability nor a
reference-ship listing assigns a master to a ship or migrates an existing game
cockpit.

Each catalog entry exposes its ID, display name, manufacturer, reference ships,
dimensions, `viewBox`, bow-up footprint geometry for bounds and hit-testing,
and raw SVG. The footprint includes the painted collar or perimeter, not the
empty `viewBox` margin. The stamp helper returns SVG `<defs>` and positioned
`<g>` markup. It scopes definition IDs and their references per instance so
multiple instances, including copies of the same cockpit, can share one host
SVG on a ShipCAD stage or in an exported SVG master.

`@void-drift/design-system-docs` publishes the canonical MDX collection entry at
`/lab/ds/game-art/cockpits`. Its `defines` names the cockpit catalog and stamp API, and
its `specs` array links to this section (`#architecture`). The page explains what
cockpits are, shows their display names from the catalog, and explains their
manufacturer visual rules and placement on ship bodies. It shows every master
at both enlarged and [flight scales](../../../ship-drawing.md#character-and-construction)
and shows how to import and place the cockpit SVGs.

### Manufacturer cockpits

The [executable cockpit catalog](../../../../packages/design-system/src/cockpits/index.ts)
defines membership and the display name for each master ID. Catalog dimensions
are length × width in ship-body units, before the perimeter stroke.

Use the [approved cockpit material language](../../factory/cockpit-materials/spec.md):
green–space–gold glass with crisp reflections that follow the surface
construction. A continuous surface does not gain a ridge from corners in its
outline. The bow-up masters preserve the material's appearance relative to the
ship when translating the material reference's `+x`-forward Canvas angles.
Where the approved treatment calls for a thin gold perimeter, use a 0.35-unit
mitered `#bba14e` stroke along the outline, not along a centre ridge.
Non-manufacturer canopies remain ship-specific and black, outside the catalog.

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
    Given a ShipCAD host SVG with two stamps of one catalog master with gradients and clips
    And the stamps have different placement points
    When I open it as a standalone SVG
    Then both stamps appear at their placement points at the master's production size and bow-up orientation
    And each stamp's gradient and clip references resolve to the definitions for that instance

  Scenario: Turn a ship in flight
    Given a catalog cockpit with glass, a collar and a reflection sits above a ship's body planes and beneath its fittings
    When the ship turns
    Then the glass, collar and reflection turn together with the ship
    And the cockpit remains above the body planes and beneath the fittings

  Scenario: Inspect the manufacturer examples
    Given the cockpit documentation entry is published
    When I open /lab/ds/game-art/cockpits
    Then I can compare every catalog master at enlarged and flight scales under its catalog display name
    And I can find the cockpit SVG imports and the linked cockpit architecture contract
    And ship-specific non-manufacturer canopies are not offered as catalog cockpits
```
