---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-08T20:27:20Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-08T20:48:18Z"
---

# Facet shade ramps

## Context

Artists need to compare and reuse shared shades without opening ShipCAD.

## Blueprint

**Contract:** [`packages/design-system/src/styles/facet-shade-ramps.css`](../../../../packages/design-system/src/styles/facet-shade-ramps.css)

**Usage:** [/lab/ds/game-art/facet-shade-ramps](../../../../packages/design-system-docs/src/content/game-art/facet-shade-ramps.mdx)

### Shade stops and naming

Every ramp uses these 11 named stops in darkest-to-lightest order: `01`, `05`, `10`, `20`, `30`, `40`, `50`, `60`, `70`, `80`, `95`. Shade token names carry their stop labels, and consumers preserve the ramp order.

`00` (black) and `100` (white) are virtual reference endpoints, not tokens or swatches. `01` and `95` are the darkest and lightest stops for the material. The labels specify order, not measured lightness or required gaps; shades may share a value.

### Ownership and reference

The designer chooses the shade values. The [Design System](../spec.md) CSS tokens are canonical.

Chrome (`chrome`) follows ADVmk.2 in the reference. Its `--facet-chrome-` tokens use the exact 11-stop ramp from [Fighter Mk.2 study §02.3](../../../../apps/web/src/content/lab/studies/advance-fighter-mk2-2026-12-07.mdx#023--chrome-lettering-on-the-first-draft). Only the ramp is shared; the lettering and other study artwork remain study-local.

The canonical MDX reference at `/lab/ds/game-art/facet-shade-ramps` shows each shade in ramp order with a token-backed swatch, its shade label, the token name and the exact authored CSS value read from the token declaration.

## Scenarios

```gherkin
Feature: Facet shade ramps

  Scenario: Update a shade in the reference
    Given the reference shows a shade backed by a Design System token
    When the designer changes that token's value
    Then the next render of the reference shows the new exact authored value and the swatch uses the changed colour
```
