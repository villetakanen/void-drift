---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-11-29T07:19:28Z"
verified: []
---

# Hull authoring

## Context

Ship designers need room to shape a hull’s outline and spine in [ShipCAD](../spec.md) while judging the result at its actual size in flight.

## Blueprint

With no saved workspace, `/lab/ship-cad` opens on a mirrored hull made of triangular faces in a large bow-up editor: the designer shapes its shoulders in plan view and raises or lowers its spine.

| Convention | Rule |
| --- | --- |
| Editor | Enlarge the hull over a one-CAD-unit grid with a distinct, visible centreline. The outline has a recognisable nose, paired shoulders and tail. A visible drag handle identifies the editable shoulder before the drag starts. |
| CAD authoring space | `x` crosses the ship: negative is port, positive is starboard, and `x = 0` is the centreline. Negative `y` is forward (bow, up on screen); positive `y` is aft. `z` is height out of the screen, with `z = 0` as the baseline. |
| Game ship-local space | `gameX = -y` (forward), `gameY = x` (right); one CAD unit equals one game ship unit. |
| Preview scale | Enlargement applies only to the editor. Show the same hull and shading live at native size (1 CSS px per CAD unit) and at the actual game-owned [`BUILD_FLIGHT_SCALE`](../../../../packages/mode-a/src/lib/build-renderer.ts) CSS px per CAD unit. |
| Shoulder drag | Move the shoulder horizontally in or out, keeping its `y` and `z` fixed. Reflect its `x` live across the centreline. Constrain travel so neither shoulder reaches or crosses the centreline and no face folds or collapses to zero area. |
| Spine height | The editable centreline vertex is abeam of the shoulders. Its `z` defaults to `0` and ranges from `-12` to `12` CAD units inclusive in `0.5`-unit steps. Height edits preserve every `x` and `y`; all other vertices stay at `z = 0`. |
| Mirrored faces | Both edits preserve symmetry, a gap-free shared seam at `x = 0`, and outward `+z` winding and normals on every face. Recalculate normals and palette steps from the edited geometry. |
| Shading | Shade each mirrored face from its surface normal against a fixed directional upper-left (port-forward-above) light using the 11-step `ship` LCH hull ramp, `0` brightest to `10` darkest. A flat face at `z = 0` uses step `5`; no intermediate colors, manual per-face overrides, light rotation or complex multi-term scoring constants. |

## Scenarios

```gherkin
Feature: Hull authoring

  Scenario: Shape the shoulders against the grid
    Given the seeded hull is open with the nose above the tail
    When I drag the shoulder handle outward and then inward
    Then both shoulders move along the same grid row before I release the handle
    And they stay equally far from the centreline on opposite sides
    And both previews show the changing width at their own scales

  Scenario: Drag past the inner limit
    Given the shoulders are at their narrowest permitted spacing
    When I drag the handle past the centreline
    Then the shoulders stay on their original sides
    And both faces remain visible and joined along the spine

  Scenario: Raise and lower the ridge
    Given the seeded hull is open with its centreline vertex at baseline height
    When I raise the centreline vertex into a ridge across a shade step
    Then both previews show the new shading without changing the outline
    And the port slope is brighter than the starboard slope
    When I lower the vertex back to baseline height
    Then both sides update live to the flat baseline shading
    When I lower it into a valley across a shade step
    Then the starboard slope is brighter than the port slope

  Scenario: Reach the height limits
    Given the centreline vertex is at `z = 0`
    When I adjust its height in `0.5`-unit steps toward either limit
    Then I can reach `z = -12` and `z = 12` but cannot move beyond them
```
