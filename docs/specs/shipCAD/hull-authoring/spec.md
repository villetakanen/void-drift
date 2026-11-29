---
generated:
  by: openai-codex/gpt-6.1-terra
  at: "2026-11-29T03:00:14Z"
verified: []
---

# Hull authoring

## Context

Ship designers need to judge a simple editable ridge at flight scale. This slice follows the [ShipCAD root spec](../spec.md).

## Blueprint

With no saved workspace, `/lab/ship-cad` opens on a seeded, bow-up hull made from one mirrored triangular object. Its triangle spans a centreline seam, with its off-centre vertex abeam of the editable centreline vertex and its other vertices fixed at `z = 0`. The designer can raise or lower the editable vertex, tilting the port and starboard faces across the spine.

| Convention | Rule |
| --- | --- |
| CAD authoring space | `x` crosses the ship: negative is port, positive is starboard, and `x = 0` is the centreline. Negative `y` is forward (bow, up on screen); positive `y` is aft. `z` is height out of the screen, with `z = 0` as the baseline. |
| Game ship-local space | `gameX = -y` (forward), `gameY = x` (right); one CAD unit equals one game ship unit. |
| Preview scale | Show the hull at native scale and at the game-owned [`BUILD_FLIGHT_SCALE`](../../../../packages/mode-a/src/lib/build-renderer.ts). |
| Height edit | The centreline vertex defaults to `z = 0` and can be adjusted from `-12` to `12` CAD units in `0.5`-unit steps. Changing `z` recalculates the mirrored face normals and their resulting palette steps. Preserve its `x = 0` lock, all planar `x`/`y` coordinates, symmetry across `x = 0`, the shared centreline seam with zero gaps, and outward `+z` winding and normals on both faces. |
| Shading | Shade each mirrored face from its surface normal against a fixed directional upper-left (port-forward-above) light using the 11-step `ship` LCH hull ramp, `0` brightest to `10` darkest. A flat face at `z = 0` uses step `5`; no intermediate colors, manual per-face overrides, light rotation or complex multi-term scoring constants. |

## Scenarios

```gherkin
Feature: Hull authoring

  Scenario: Raise and lower the ridge
    Given the seeded hull is open with its centreline vertex at baseline height
    When I raise the centreline vertex into a ridge across a shade step
    Then both sides update live and remain joined at the centreline
    And the port slope is brighter than the starboard slope
    When I lower the vertex back to baseline height
    Then both sides update live to the flat baseline shading
    When I lower it into a valley across a shade step
    Then the starboard slope is brighter than the port slope

  Scenario: Reach the height limits
    Given the centreline vertex is at `z = 0`
    When I adjust its height in `0.5`-unit steps toward either limit
    Then I can reach `z = -12` and `z = 12` but cannot move beyond them

  Scenario: Inspect the ridge at both scales
    Given I can see the native and flight-scale previews of the seeded hull
    When I edit the centreline vertex height
    Then both previews update live to show the edited hull and its shading
```
