---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-12T16:55:44Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-12T17:34:20Z"
---

# Add Face

## Context

A ShipCAD [mesh](../../model/spec.md) is made of triangular faces between nodes. Moving nodes changes a mesh's shape but never its outline or its number of faces, so a fin, an extra wing plate or a notch in the hull needs new faces.

Add Face is the tool that grows a mesh. The designer clicks three points on the [Editor](../spec.md) stage, each an existing node or an empty spot, and they become a new triangle. Each further click adds one more triangle on the last edge, the way a pen tool lays down a path. The new face is part of the mesh like any other: it is shaded, it can be moved and linked into [panels](../body-shaping/panels/spec.md), and it shows in the [Previews](../../previews/spec.md) and the export.

The model is mirrored, so every new node and face comes with its twin on the other side. Faces of one mesh cover the plan [without overlapping](../body-shaping/spec.md#blueprint): a new face may meet the mesh along its edges, but never cover part of it. Layering is done with separate meshes.

The centreline is where mirrored faces meet. A fixed on-screen tolerance makes it as easy to place a point on that seam at any zoom.

## Blueprint

Add Face is an editing tool on the Build rail. [Selection tools](../../selection/tools/spec.md) own its activation, its `F` shortcut, its checked state and how it gives way to a selection tool. While it is active it owns stage input in place of the [Editor stage input rules](../spec.md#blueprint).

| Term | Meaning |
| --- | --- |
| Point | An existing node of the target mesh, or a new position on the stage. |
| Pending points | The zero, one or two points placed towards the next face, in the order placed. They are tool state: not part of the [model](../../model/spec.md) or the [Selection](../../selection/spec.md), and never saved or exported. A new position becomes a node only when its face is made. |
| Target mesh | The [active editing mesh](../spec.md#active-editing-layer). It receives the nodes and faces. Add Face is unavailable without an active mesh. |

| Stage input | Effect |
| --- | --- |
| Pointer moves | A preview follows the pointer from the pending points: a line from one, a triangle from two, each with its mirror twin. It shows the same point the click would place, including the centreline snap or node reuse. The node a click would reuse is the shared hover candidate. |
| Click a node | That node is the point, even within the centreline snap distance. The hit is the topmost drawn node whose hit area contains the pointer, as in [Node selection](../node-selection/spec.md), among the target mesh's nodes. |
| Click anywhere else | Use normal position snapping, except set `x = 0` when the pointer is at most 8 CSS px horizontally from the CAD `x = 0` centreline in the current [View](../view/spec.md). Measure to that line even when Grid is off. Beyond 8 CSS px, keep the normal snap result without excluding `x = 0`. |
| Third point | Makes the face, unless refused. The last two points stay pending, so the faces form a strip. |
| `Escape` with the Add Face stage control focused | Drops the pending points. Add Face stays active. |
| `Backspace` with the Add Face stage control focused | Drops the last pending point. |
| Arrow keys, then `Enter`, with the Add Face stage control focused | Arrows move a keyboard position one `0.25` step in `x` or `y`; `Enter` places the point using normal position snapping and node reuse, without the wider pointer snap. The position starts at the last pending point, or at `x = 0`, `y = 0` without one. The preview follows whichever of the pointer and the keyboard position moved last. Space places nothing: it belongs to [View](../view/spec.md). |

Normal position snapping rounds `x` and `y` to `0.25`-unit steps and clamps both to [Body shaping](../body-shaping/spec.md#blueprint)'s signed bounds of `-64` to `64` CAD units. After normal or centreline snapping, reuse the topmost drawn eligible node whose `x` and `y` exactly match the snapped position. As with direct hits, only the target mesh's nodes qualify. If no eligible node matches, use a new position at `z = 0`. The wider snap applies only to Add Face pointer placement and its preview; it changes neither the grid display nor other tools.

A stage click gives focus to the Add Face stage control. A click on a point that is already pending places nothing. The stage shows the nodes as Select Node does, with the selected nodes marked, and marks the pending points distinctly from both selected nodes and the hover candidate. It shows no shoulder handle.

| Rule | Behaviour |
| --- | --- |
| Seeding | Activating Add Face while one or two nodes of the active mesh are selected makes them the first pending points, in selection order. Three or more selected nodes do not seed. |
| Mirror | Every new node off the centreline is made with its mirror twin. A new position whose snapped `x` is `0` makes one centreline node without a twin; every other new position is at least `0.25` from the centreline, as Body shaping's Symmetry requires. Two new positions that mirror each other become one twin pair. Every new face is made with its twin face, as [Model](../../model/spec.md#blueprint) derives it; a face that is its own twin gets none. |
| Winding | The face and its twin store their nodes in outward `+z` winding, whatever order the points were placed in. |
| Heights and panels | Adding a face moves no node. The new faces join no [panel](../body-shaping/panels/spec.md). |
| Identity and order | New nodes and faces take fresh identities under Model's [identity rules](../../model/spec.md#constraints). They join the end of the target mesh's run in the model's node and face order, in the order made, each twin directly after its original. |
| Result | The new faces are shaded at once under the [Light](../light/spec.md#facet-shading) shading rule. The stage, the [Previews](../../previews/spec.md), workspace autosave and the [SVG master](../../export/spec.md) follow the model. Neither the Previews nor the SVG master shows the preview or the pending points. |
| Selection | Making faces changes no kind's remembered selection. Placing points does not select, deselect or clear. Leaving Add Face drops the pending points and clears its hover candidate. A layer change also drops pending points and the preview, even if Add Face stays active. |

### Constraints

A refused point makes no node and no face and leaves the pending points as they were. Nothing interrupts the designer: while the pointer or keyboard position is where the third point would be refused, the preview is drawn in the error role, and [Tool options](../tool-options/spec.md) names the reason.

| Refused when | Tool options text |
| --- | --- |
| The three points are in one line in plan, so the face has no area. | `These points are in a line.` |
| A face of the target mesh already spans the same three nodes. | `This face already exists.` |
| The face would overlap a face of the target mesh in plan, which Body shaping's [Valid shape](../body-shaping/spec.md#blueprint) rule forbids. | `This face would overlap another face of the mesh.` |
| The face would overlap its own twin, which is a fold across the centreline. | `This face would overlap its mirror twin.` |

The Tool options pane is titled `Add Face` and holds one line of text and no control: the refusal text while one applies, and otherwise `0 of 3 points`, `1 of 3 points` or `2 of 3 points` for the pending points.

## Scenarios

```gherkin
Feature: Add Face

  Scenario: Add a face from two selected nodes and one click
    Given the seeded model in Select Node with the port wing tip selected first and the port wing root second
    When I press F
    Then Add Face is active with those two nodes pending and Tool options shows `2 of 3 points`
    And a preview triangle and its mirror twin follow the pointer
    When I click empty stage at `x = -7.1`, `y = 16.9`
    Then the mesh has a new node at `x = -7`, `y = 17`, `z = 0` and its twin at `x = 7`, `y = 17`, `z = 0`
    And a new face spans the port wing tip, the port wing root and the new node, with its twin face to starboard
    And both faces wind outward, show shade step 5 on the stage and appear in the previews
    And the new nodes and faces come last in the mesh's node and face order, and neither face is in a panel
    And the same two nodes are the remembered node selection

  Scenario: Continue a strip and end it
    Given Add Face has just made a face from the port wing tip, the port wing root and a new node at `x = -7`, `y = 17`
    Then the port wing root and the new node are pending
    When I click the port transom node
    Then a second face spans the port wing root, the new node and the port transom, with its twin face
    And the new node and the port transom are pending
    When I press Backspace
    Then only the new node is pending
    When I press Escape
    Then no point is pending, both faces remain and Add Face is still active

  Scenario Outline: Snap at exactly 8 CSS px with Grid off
    Given Add Face is active with the port transom and the transom centre pending
    And Grid is off and the view level is <level> CSS px per CAD unit
    When I point at empty stage at `x = <x>`, `y = 24.1`, exactly 8 CSS px horizontally from the CAD centreline
    Then the preview puts the third point at `x = 0`, `y = 24`
    When I click there
    Then the mesh has one new node at `x = 0`, `y = 24` without a mirror twin
    And the new face has its twin face spanning the starboard transom, the transom centre and the new node

    Examples:
      | level | x     |
      | 16    | -0.5  |
      | 32    | 0.25  |

  Scenario: Prefer an existing node hit to the centreline snap
    Given Add Face has one point pending and the view level is 32 CSS px per CAD unit
    And an eligible node at `x = 0.25` is the only node hit at its centre
    When I point at that node, 8 CSS px from the centreline
    Then the preview ends at that node and marks it as the hover candidate
    When I click there
    Then that node, not a centreline position, is the second pending point

  Scenario: Reuse a node at the snapped coordinates without hitting it
    Given Add Face is active with the port transom pending at a view level of 16 CSS px per CAD unit
    When I point at `x = 0.5`, `y = 20.1`, outside every node hit area
    Then the preview ends at the transom centre at `x = 0`, `y = 20` and marks it as the hover candidate
    When I click there
    Then the transom centre is the second pending point

  Scenario: Snap to the active mesh's node under another layer
    Given Add Face is active on the lower mesh with no points pending at a view level of 16 CSS px per CAD unit
    And two meshes each have a centreline node at `x = 0`, `y = 20`
    When I point at `x = 0.5`, `y = 20.1`, outside every node hit area
    Then the preview marks the lower mesh's node as the hover candidate
    When I click there
    Then the lower mesh's node is the first pending point

  Scenario: Make a face that is its own twin
    Given Add Face is active with the port transom and the starboard transom pending
    When I click empty stage at `x = 0`, `y = 24`
    Then one face spans both transom nodes and the new centreline node
    And no twin face is made

  Scenario Outline: Keep the screen-space snap and range clamp across zoom levels
    Given Add Face is active with the port transom pending at a view level of <level> CSS px per CAD unit
    And the view is panned so the aft limit is in view
    When I point at `x = 0.2`, `y = 64.4` on empty stage, <distance> CSS px horizontally from the centreline
    Then the preview ends at `x = <snapped x>`, `y = 64`

    Examples:
      | level | distance | snapped x |
      | 32    | 6.4      | 0         |
      | 64    | 12.8     | 0.25      |

  Scenario: Refuse a face that overlaps the mesh
    Given Add Face is active with the port wing tip and the port wing root pending
    When I move the pointer inside an existing face of the mesh
    Then the preview is drawn in the error role and Tool options shows `This face would overlap another face of the mesh.`
    When I click there
    Then the model is unchanged and the same two points are pending

  Scenario: Refuse points in a line and an existing face
    Given Add Face is active with the port wing tip and the port wing root pending
    When I click empty stage at `x = -10`, `y = 13`
    Then no node or face is made and Tool options showed `These points are in a line.`
    When I press Escape and click the three nodes of an existing face
    Then no face is made and Tool options showed `This face already exists.`

  Scenario: Add to the active mesh regardless of whole-part selection
    Given I selected the upper mesh, then Shift-added and Shift-removed the lower mesh
    And the lower mesh is active with only the upper mesh selected
    When I activate Add Face and click where a node of each mesh overlaps
    Then the lower mesh's node is the pending point
    When I click a node of the upper mesh clear of every lower-mesh node
    Then the second point is a new position at the snapped click, not that node

  Scenario: Start a new strip after changing layers
    Given Add Face is active with two points pending on Hull and an empty fin mesh in the model
    When I activate Select Layer and select the fin in the Layers list
    And I return to Add Face
    Then Add Face has zero points and no preview or hover mark
    When I place three valid new points
    Then the nodes and faces are added only to the fin

  Scenario: Place a point from the keyboard
    Given Add Face is active with the Add Face stage control focused and the port wing root, at `x = -4`, `y = 13`, as the only pending point
    When I press ArrowDown four times and then Enter
    Then the second pending point is the new position `x = -4`, `y = 14`

  Scenario: Keep a keyboard step inside the pointer snap distance
    Given Add Face is active with an empty target mesh, no point pending and the Add Face stage control focused
    And the view level is 16 CSS px per CAD unit
    When I press ArrowRight and then Enter
    Then the first pending point is `x = 0.25`, `y = 0`, even though that is only 4 CSS px from the centreline

  Scenario: Leave Add Face with a point pending
    Given Add Face is active with one new position pending and two nodes in the remembered node selection
    When I press N
    Then Select Node is active with the same two nodes selected
    And the model has no new node and no point is pending
    When I press F and then Escape
    Then the two selected nodes seeded Add Face and are then dropped as pending points, and they stay selected
```
