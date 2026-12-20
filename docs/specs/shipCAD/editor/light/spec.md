---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T09:10:32Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T14:11:38Z"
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

Light Options provides keyboard-adjustable **Direction** and **Elevation** controls in degrees. **Reset light** restores only the two angles. At overhead elevation, direction stays visible and editable for use when the light is lowered. Switching tools hides the stage control and preserves the light.

### Facet shading

For an outward unit normal `N` and unit vector `L` toward the source, let `d = dot(N, L) − L.z`. **Classic** uses `d` directly. **Balanced** divides positive `d` by `max(1/3, 1 − L.z)` and keeps zero and negative values. The divisor limits highlight amplification to three even as the light approaches overhead. At exactly 90°, use `L = (0, 0, 1)` for every bearing.

Multiply the result by facet contrast (100% = 1). Subtract five times that value from 5, round to the nearest integer with ties toward the larger integer, then clamp to steps 0 through 10. Steps index the mesh’s eleven [colormap stops](../color/spec.md#mesh-colormaps) from brightest to darkest. A level deck has automatic step 5 (stop 40) at every height and light angle. Face height alone does not affect the automatic step. Add the signed [surface adjustment](../surface-selection/tool-options/spec.md) to the automatic step and clamp the resulting index to 0 through 10. A positive adjustment darkens the surface and a negative adjustment lightens it.

[Panel faces](../body-shaping/panels/spec.md) share their plane’s normal and shade. [Circles](../../model/circles/spec.md) retain their fixed gradients at every light angle, response and contrast. Cockpits and [stamps](../../model/mesh-stamps/spec.md) keep their own colors. Face readouts, stage fills and all visible [previews](../../previews/spec.md) update together. The [exported SVG](../../export/spec.md) shows the same shading and carries the light in its model so reopening the model reproduces the fills. Flight uses the baked artwork.

## Scenarios

```gherkin
Feature: Light

  Scenario: Shade a new design at its default light
    Given a new design uses Balanced at 100% contrast and the exact default light vector
    And a triangular face has vertices (0, 0, 0), (32, 0, i/2) and (0, 32, i/4) in world units
    When I decrease i from 64 to −128 one integer at a time
    Then its readout passes through all eleven stops from 95 to 01

  Scenario: Bound highlights near overhead
    Given Balanced uses 200% contrast at 89° elevation
    When a facet normal points directly toward the light
    Then its readout shows stop 40

  Scenario: Choose Balanced for an older design
    Given I open a design with no saved facet response
    When I change the light angles
    Then its response remains Classic
    When I select Balanced in Light Options
    Then its faces use the Balanced response

  Scenario: Separate shallow slopes with facet contrast
    Given Balanced facets have responses of 0.04 and 0.08 before contrast
    And both show step 5 at 100%
    When I raise Facet contrast with the keyboard to 200%
    Then the facets show steps 5 and 4 respectively and their vertices stay fixed
    When I reset Facet contrast
    Then contrast returns to 100% and the angles and response mode stay fixed

  Scenario Outline: Limit keyboard contrast changes
    Given Facet contrast is at <start>
    When I press the <key> arrow once on Facet contrast
    Then the value is <end>

    Examples:
      | start | key   | end  |
      | 50%   | left  | 50%  |
      | 50%   | right | 60%  |
      | 200%  | right | 200% |

  Scenario: Light a ridge from the opposite side
    Given a ridge has mirrored port and starboard slopes lit from port at deck level
    When I drag the light to starboard
    Then the slopes exchange their shade steps in the editor and previews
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
