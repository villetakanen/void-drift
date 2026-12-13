---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-13T07:17:39Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-13T12:32:58Z"
---

# Circles

## Context

Void Drift's equipment artwork combines angular, faceted structures with circular mechanical details. The [Ion Point Defence base](../../../../../packages/mode-a/src/lib/point-defence-art.ts), for example, uses two concentric discs with opposing gradients to create the impression of a raised rim surrounding a recessed surface.

ShipCAD's triangular meshes describe faceted surfaces well, but approximating a smooth circumference requires many small faces. A circular layer preserves the exact silhouette at any scale and gives the artwork a simple means of expressing depth through a material gradient. Layering these discs with meshes extends the same visual language to equipment and ship detailing.

## Blueprint

Each circle occupies one layer and draws one solid disc. Its finite centre coordinates `x` and `y` and finite positive radius use CAD units. It stores its own [colormap ID](../../editor/color/spec.md#mesh-colormaps) and one appearance, Raised or Recessed. A circle has no nodes, faces, mirror twin or host mesh. It contributes its centre plus and minus its radius on each axis to the artwork bounds.

Draw a two-stop linear gradient across the diameter. Its first endpoint lies on the rim toward the default [Light](../../editor/light/spec.md) bearing, along the CAD vector `(-2, -1)` from the centre. Its last endpoint lies diametrically opposite. Both endpoints move and scale with the disc. Use the circle's colormap at both ends.

| Appearance | First endpoint (0%) | Opposite endpoint (100%) |
| --- | --- | --- |
| Raised | Stop `70` | Stop `10` |
| Recessed | Stop `10` | Stop `70` |

The disc has no outline. Editing the model light leaves every circle gradient fixed in ship coordinates. The stage, flight previews and SVG master use the same gradient.

## Scenarios

```gherkin
Feature: Circles

  Scenario: Stack two discs to draw a mount
    Given a Raised Weapon circle of radius 4 beneath a concentric Recessed Weapon circle of radius 3
    When I view the model bow-up
    Then the visible outer rim is brighter toward port-forward and the inner disc is darker on that side
    When I turn the model light toward starboard
    Then both gradients retain their original endpoints and colors

  Scenario: Bound a detached disc
    Given a design whose only artwork is a circle at (7, -3) with radius 2
    When ShipCAD computes the artwork bounds
    Then the bounds extend from (5, -5) to (9, -1)
```
