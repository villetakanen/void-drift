---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-03T11:32:33Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-03T11:33:48Z"
---

# Facet shade ramps

## Context

Artists need to compare and reuse shared shades without opening ShipCAD.

## Blueprint

**Contract:** `packages/design-system/src/styles/facet-shade-ramps.css`

**Usage:** [/lab/ds/lch-colour-scales](../../../../packages/design-system-docs/src/content/lch-colour-scales.mdx)

### Shade stops and naming

Every ramp uses these 11 named stops in darkest-to-lightest order: `01`, `05`, `10`, `20`, `30`, `40`, `50`, `60`, `70`, `80`, `95`. Shade token names carry their stop labels, and consumers preserve the ramp order.

`00` (black) and `100` (white) are virtual reference endpoints, not tokens or swatches. `01` and `95` are the darkest and lightest stops for the material. The labels specify order, not measured lightness or required gaps; shades may share a value.

### Ownership and reference

The designer chooses the shade values. The [Design System](../spec.md) CSS tokens are canonical.

The canonical MDX reference at `/lab/ds/lch-colour-scales` shows each shade in ramp order with a token-backed swatch, its shade label, the token name and the exact authored CSS value read from the token declaration.

## Scenarios

```gherkin
Feature: Facet shade ramps

  Scenario: Update a shade in the reference
    Given the reference shows a shade backed by a Design System token
    When the designer changes that token's value
    Then the next render of the reference shows the new exact authored value and the swatch uses the changed colour
```
