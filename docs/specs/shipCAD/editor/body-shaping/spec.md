---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T04:08:54Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T04:10:12Z"
---

# Body shaping

## Context

Ship designers need to shape a mesh by moving its nodes in the [Editor](../spec.md) while judging the result in the [Previews](../../previews/spec.md). The editing bounds accommodate narrow Bug-sized hulls with small folds and broad Corvette-sized hulls with long wings without enlarging the starter mesh.

## Blueprint

With no saved workspace, the editor opens with one mirrored mesh, `Hull`, made of triangular faces. Its outline spans `44 × 28 u` (length × width) and has a recognisable nose, paired shoulders and tail.

Select Node exposes a draggable starboard shoulder slider handle, a mirrored port shoulder marker and a spine marker only for those nodes on the [active editing mesh](../spec.md#active-editing-layer). With the handle focused, `Home` and `End` ask for the smallest and largest distance from the centreline, respectively. Leaving Select Node for another tool or changing the active layer cancels a shoulder drag. The handle is a dedicated geometry control. Its drag changes the shoulder pair's distance from the centreline, independently of which nodes are selected. The X, Y and Z height sliders in [Node options](../node-selection/tool-options/spec.md) edit the position of the selected nodes.

| Control or rule | Behaviour |
| --- | --- |
| Node position | Every node has its own `x`, `y` and `z`. An edit to one coordinate preserves the other coordinates and other nodes except for the mirror twin, panel height adjustments and the positions that follow [edge locks](#edge-locked-nodes). |
| Panels | Linked faces stay in one plane. [Panels](panels/spec.md) owns linking and unlinking and how a panel is drawn and saved. [Panel flatness](panels/flatness/spec.md) owns which heights move to keep a panel flat. |
| Symmetry | A mirrored node and its twin always share one distance from the centreline, one `y` and one `z`, on opposite sides of `x = 0`: setting any of them on either node sets both. A mirrored node stays on its own side. Direct position edits stop at `0.25` WU from the centreline. [File conversion](../../model/file-format/spec.md) preserves valid smaller distances. A centreline node, such as the nose, spine and transom centre, has no twin and stays at `x = 0`. The spine node is the centreline vertex every face of the seeded mesh shares; the seeded mesh places it abeam of the shoulders. |
| Ranges | Signed X, Y and Z coordinates range from −64 to +64 WU inclusive. X distance from the centreline ranges from 0 to 64 WU. Z defaults to deck height (0 WU). Direct edits step by 0.25 WU on each axis. Heights set by panels, coordinates determined by edge locks and coordinates set by [mesh transforms](../mesh-selection/tool-options/spec.md#mesh-transform) stay within the bounds but need not land on the edit steps. |
| Valid shape | No face folds or collapses to zero area in plan, no two faces of one mesh overlap in plan, and every panel is flat with its nodes inside the ranges. Only shared area is overlap: faces of one mesh may touch at nodes and anywhere along their edges. Faces of different meshes may overlap, which is how meshes layer. A direct coordinate edit that asks for a value breaking this, or one outside the ranges and symmetry limits, applies the closest valid on-step value to the request. Nodes edited together by such an edit all take the closest on-step value that is valid as their shared value, whatever values they started from. |
| Shoulder drag | Move the shoulder pair horizontally in or out, keeping `y` fixed, and `z` fixed unless a panel sets it, live on both sides. The handle follows the starboard shoulder's `x` and `y`, offset from the node so the node stays selectable, and edits the same distance the X slider shows for a shoulder, snapped to `0.25`-unit steps while dragging and under the same symmetry, range and valid-shape limits. It has no limits of its own. |
| Mirrored faces | Every edit, including [Add Face](../add-face/spec.md) and [Remove Face](../remove-face/spec.md), preserves symmetry and outward `+z` winding and normals on the surviving faces. Where faces meet at `x = 0`, edits keep their shared seam gap-free; Remove Face can open part of the centreline by taking faces away. Recalculate normals and palette steps from the edited geometry. |
| Shading | Resolve the surface normal against the model’s [Light](../light/spec.md#facet-shading) to derive the face’s shade step. |

### Edge-locked nodes

[Split Edge](../split-edge/spec.md) creates [edge-locked nodes](../../model/spec.md#edge-locks). Whenever either anchor moves on any axis, including through shoulder drag, Node options, Link or Panel flatness, every node locked to that anchor follows its interpolated 3D position at its existing ratio. Apply the Valid shape rule to the entire result, including the dependent nodes, when choosing the closest valid on-step value for an anchor edit.

Slide sets one shared `t` for the selected locked nodes and their mirror twins. Use `0.05` steps from `0.05` to `0.95`, inclusive. Apply the closest valid shared step if the requested slide would break Valid shape, a range or symmetry limit, such as by folding a face when the moving node would pass its neighbour. If no step is valid, leave the model unchanged. Slide preserves the anchors and their positions for every lock it edits.

Unlock removes the selected locks and the locks of their mirror twins without moving a node or changing the selection. The resulting free nodes keep their exact coordinates until an edit changes them. The next direct edit on each axis uses that axis's normal steps; [Node options](../node-selection/tool-options/spec.md) owns stepping from an off-step value.

## Scenarios

```gherkin
Feature: Body shaping

  Scenario: Leave Node mode during a shoulder drag
    Given I am dragging the shoulder handle in Select Node
    When Select Surface becomes active
    Then the drag is cancelled and further pointer movement does not move the shoulders

  Scenario: Change layers during a shoulder drag
    Given I am dragging Hull's shoulder handle in Select Node
    When I activate Select Layer and select an empty mesh in the Layers list
    And I return to Select Node
    Then Hull's shoulder handle and geometry marks are absent
    And further pointer movement does not move Hull's shoulders

  Scenario: Shape the shoulders against the grid
    Given the seeded model is open with the nose above the tail
    When I drag the shoulder handle outward and then inward
    Then both shoulders move along the same grid row before I release the handle
    And they stay equally far from the centreline on opposite sides
    And the previews show the changing width at their own scales

  Scenario: Drag past the inner limit
    Given the seeded model is open
    When I drag the handle past the centreline
    Then the shoulders stop 0.25 from the centreline on their original sides
    And both faces remain visible and joined along the spine

  Scenario: Reach the expanded bounds without changing the seed
    Given I opened the seeded Hull with an outline 44 units long and 28 units wide
    When I drag the shoulder handle outward past the starboard bound
    Then the shoulders stop at `x = -64` and `x = 64`
    When I select the nose and press Home on Y in Node options
    Then the nose reaches `y = -64`

  Scenario: Raise and lower the ridge
    Given the seeded model is open with the default light and every node at baseline height
    When I raise the spine node into a ridge across a shade step
    Then the previews show the new shading without changing the outline
    And the port slope is brighter than the starboard slope
    When I lower the spine node back to baseline height
    Then both sides update live to the flat baseline shading
    When I lower it into a valley across a shade step
    Then the starboard slope is brighter than the port slope

  Scenario: Stop a node before faces of one mesh overlap
    Given the seeded model with a face added on the port wing tip, the port wing root and a new node at `x = -4.5`, `y = 16`
    And the port transom is 4 from the centreline at `y = 20`
    When I ask for 7 in X for the port transom in Node options
    Then both transoms are 5 from the centreline, the closest value at which no faces of the mesh overlap
    And the face spanning the spine, the port transom and the port wing root meets the added face only at the port wing root

  Scenario: Rest a node on another face's edge
    Given the seeded model with a face added on the port wing tip, the port wing root and a new node at `x = -7`, `y = 17`
    When I ask for 2 in X for the new node in Node options
    Then the new node and its twin are 4 from the centreline, each on the edge between its side's wing root and transom
    And the added faces share no area with any other face of the mesh

  Scenario: Reach the height limits
    Given a free node can reach either height limit and is at `z = 0`
    When I adjust its height in quarter-WU steps toward either limit
    Then I can reach `z = -64` and `z = 64` but cannot move beyond them

  Scenario: Drag the handle after moving the shoulders with X
    Given I set the port shoulder 10 from the centreline and to `y = 2` in Node options
    Then the shoulder handle has followed the starboard shoulder to `x = 10`, `y = 2`, clear of the node
    When I click the starboard shoulder node
    Then it is selected
    When I drag the handle outward
    Then both shoulders move apart along `y = 2` in `0.25`-unit steps
    And X in Node options shows each step when a shoulder is selected

  Scenario: Follow an anchor without snapping
    Given a node is locked at `t = 0.30` from A to B
    And A and B bound a split surface held flat by a panel
    When I raise B by `0.5` without changing A and the edit is valid
    Then the locked node rises by `0.15` at the same `t`
    And the split surface stays flat

  Scenario: Limit a slide before a sub-edge collapses
    Given two successive nodes along a split panel boundary have ratios `0.50` and `0.65` on the same anchor segment
    And the first node can reach `0.60` but reaching or passing the second would collapse or fold a face
    When I request `0.70` for the first node using Slide
    Then the first node and its twin stop at `0.60`, the closest valid ratio
    And the second node stays at `0.65`

  Scenario Outline: Shape and reopen a mirrored fold
    Given a <hull> hull with a mirrored node pair that can reach the height limit
    When I set the pair to <height> WU across a shade step
    Then its plan outline stays fixed and linked panels stay flat
    And the stage, four previews and exported artwork show the affected face shades
    When I reopen the saved design
    Then the pair retains that height and untouched off-step coordinates retain their exact values
    When I nudge the pair one step toward deck
    Then its height is <next> WU

    Examples:
      | hull           | height | next   |
      | Bug-sized      | -64    | -63.75 |
      | Corvette-sized | 64     | 63.75  |

  Scenario: Restore node positions
    Given the nose is at `y = -28`, `z = 3` and both shoulders are 10 from the centreline at `z = -1.5`
    When I reload ShipCAD in the same browser after autosave
    Then every node returns at its saved `x`, `y` and `z` with the same face shading
```
