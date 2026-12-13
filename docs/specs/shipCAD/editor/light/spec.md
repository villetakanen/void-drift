---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-13T06:39:32Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-13T07:16:39Z"
---

# Light

## Context

Void Drift uses light and dark facets to show the shape of a hull at flight scale. In ShipCAD, where those ships are designed, the light’s direction and elevation determine which slopes appear brighter or darker. ShipCAD saves the light with each ship design so the exported artwork keeps the same shading.

## Blueprint

Each design has one directional light for all meshes. Direction is the bearing toward the source, clockwise from the bow (0°) through starboard (90°), aft (180°) and port (270°). It wraps at 360° and is stored in [0°, 360°). Elevation ranges from level with the deck (0°) to overhead (90°), inclusive.

New designs and **Reset light** use the exact CAD unit vector `(-2/3, -1/3, 2/3)` toward port, forward and above. Opening the tool, saving, reloading or editing the other angle preserves each angle’s precision, even when its readout rounds. The [file format](../../model/file-format/spec.md#decoding-and-normalization) governs defaults for earlier designs.

### Controls

[Light](../../selection/tools/spec.md) works on any layer, with any selection or an empty design. It preserves the selection mode, remembered selections, active layer and geometry.

The stage handle shows the source bearing. Dragging it around the visible stage centre changes direction and preserves elevation. Its full turn uses as much of the available stage as fits clear of edges, previews and controls, including when the layout changes. The handle stays fixed on screen during pan and zoom. An armed [pan](../view/spec.md) takes precedence. Once a light drag starts, it holds the view and continues outside the sweep until release, cancellation or a tool change.

Light Options provides keyboard-adjustable **Direction** and **Elevation** controls in degrees. **Reset light** restores both angles. At overhead elevation, direction stays visible and editable for use when the light is lowered. Switching tools hides the stage control and preserves the light.

### Facet shading

For an outward unit surface normal `N` and unit vector `L` toward the source, the shade step is `5 - 5 × (dot(N, L) - L.z)`, rounded to the nearest integer (ties toward the larger integer) and clamped to 0 through 10. Steps index the mesh’s eleven [colormap stops](../color/spec.md#mesh-colormaps) from brightest to darkest. A level deck uses step 5 at every height and light angle. Face height and per-face overrides do not affect the step.

[Panel faces](../body-shaping/panels/spec.md) share their plane’s normal and shade. [Circles](../../model/circles/spec.md) retain their fixed gradients at every light angle. Cockpits and [stamps](../../model/mesh-stamps/spec.md) keep their own colors. Face readouts, stage fills and all visible [previews](../../previews/spec.md) update together. The [exported SVG](../../export/spec.md) shows the same shading and carries the light in its model so reopening the model reproduces the fills.

## Scenarios

```gherkin
Feature: Light

  Scenario: Light a ridge from the opposite side
    Given a ridge has port and starboard slopes lit from port at deck level
    When I drag the light to starboard
    Then the starboard slope brightens and the port slope darkens in the editor and previews
    And the exported artwork shows the same ridge shading

  Scenario: Use the full sweep with previews open
    Given Options and all four previews are open
    When I drag the handle through a full turn
    Then it stays within reach and clear of the previews and View controls
    When I release it and start a Space-pan from the handle
    Then the ship pans while the handle and light direction stay fixed

  Scenario: Set a bearing while the light is overhead
    Given the light is overhead
    When I set Direction to 90° with the keyboard
    Then the handle is on the starboard side of the stage and the shading stays the same
    When I save, reopen the design and lower the light
    Then the slopes receive light from starboard

  Scenario: Restore the default light
    Given I have opened an earlier design that had no saved light
    When I change both angles and choose Reset light
    Then every mesh face returns to its shade on opening
```
