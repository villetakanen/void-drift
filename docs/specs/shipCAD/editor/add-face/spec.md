---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-12-01T04:30:30Z"
verified: []
---

# Add Face

## Context

A ShipCAD [mesh](../../model/spec.md) is made of triangular faces between nodes. Moving nodes changes a mesh's shape but never its outline or its number of faces, so a fin, an extra wing plate or a notch in the hull needs new faces.

Add Face is the tool that grows a mesh. The designer clicks three points on the [Editor](../spec.md) stage, each an existing node or an empty spot, and they become a new triangle. Each further click adds one more triangle on the last edge, the way a pen tool lays down a path. The new face is part of the mesh like any other: it is shaded, it can be moved and linked into [panels](../body-shaping/panels/spec.md), and it shows in the [Previews](../../previews/spec.md) and the export.

The model is mirrored, so every new node and face comes with its twin on the other side. Faces of one mesh cover the plan [without overlapping](../body-shaping/spec.md#blueprint): a new face may meet the mesh along its edges, but never cover part of it. Layering is done with separate meshes.

## Blueprint

Add Face is an editing tool on the Build rail. [Selection tools](../../selection/tools/spec.md) own its activation, its `F` shortcut, its checked state and how it gives way to a selection tool. While it is active it owns stage input in place of the [Editor stage input rules](../spec.md#blueprint).

| Term | Meaning |
| --- | --- |
| Point | An existing node of the target mesh, or a new position on the stage. |
| Pending points | The zero, one or two points placed towards the next face, in the order placed. They are tool state: not part of the [model](../../model/spec.md) or the [Selection](../../selection/spec.md), and never saved or exported. A new position becomes a node only when its face is made. |
| Target mesh | The mesh that receives the nodes and faces. |

| Stage input | Effect |
| --- | --- |
| Pointer moves | A preview follows the pointer from the pending points: a line from one, a triangle from two, each with its mirror twin. It shows where a click would snap. The node a click would reuse is the shared hover candidate. |
| Click a node | That node is the point. The hit is the topmost drawn node whose hit area contains the pointer, as in [Node selection](../node-selection/spec.md), among the target mesh's nodes once the target is fixed. |
| Click anywhere else | The point is a new position: the click snapped to the `0.25`-unit `x` and `y` grid, moved to the closest position inside [Body shaping](../body-shaping/spec.md)'s ranges, at `z = 0`. A position that lands on a target-mesh node is that node. |
| Third point | Makes the face, unless refused. The last two points stay pending, so the faces form a strip. |
| `Escape` with the Add Face stage control focused | Drops the pending points. Add Face stays active. |
| `Backspace` with the Add Face stage control focused | Drops the last pending point. |
| Arrow keys, then `Enter`, with the Add Face stage control focused | Arrows move a keyboard position one `0.25` step in `x` or `y`; `Enter` places the point there as a click would. The position starts at the last pending point, or at `x = 0`, `y = 0` without one. The preview follows whichever of the pointer and the keyboard position moved last. Space places nothing: it belongs to [View](../view/spec.md). |

A stage click gives focus to the Add Face stage control. A click on a point that is already pending places nothing. The stage shows the nodes as Select Node does, with the selected nodes marked, and marks the pending points distinctly from both selected nodes and the hover candidate. It shows no shoulder handle.

| Rule | Behaviour |
| --- | --- |
| Target mesh | The one mesh in the remembered mesh selection, when that selection holds exactly one mesh; cockpits in it do not count. Otherwise the mesh of the first node among the points, seeds included; until then a click can hit a node of any mesh. If a face is made from three new positions, the target is the last mesh in the model's order, which is the topmost. The target holds until no point is pending. Add Face is unavailable when the model has no mesh. |
| Seeding | Activating Add Face while the remembered node selection holds one or two nodes makes them the first pending points, in selection order. Nodes of two meshes, or of a mesh other than a target the mesh selection fixes, do not seed, and neither do three or more nodes. |
| Mirror | Every new node off the centreline is made with its mirror twin. A new position whose snapped `x` is `0` makes one centreline node without a twin; every other new position is at least `0.25` from the centreline, as Body shaping's Symmetry requires. Two new positions that mirror each other become one twin pair. Every new face is made with its twin face, as [Model](../../model/spec.md#blueprint) derives it; a face that is its own twin gets none. |
| Winding | The face and its twin store their nodes in outward `+z` winding, whatever order the points were placed in. |
| Heights and panels | Adding a face moves no node. The new faces join no [panel](../body-shaping/panels/spec.md). |
| Identity and order | New nodes and faces take fresh identities under Model's [identity rules](../../model/spec.md#constraints). They join the end of the target mesh's run in the model's node and face order, in the order made, each twin directly after its original. |
| Result | The new faces are shaded at once under Body shaping's Shading rule. The stage, the [Previews](../../previews/spec.md), workspace autosave and the exported files follow the model. The Previews and the exports never show the preview or the pending points. |
| Selection | Making faces changes no kind's remembered selection. Add Face never selects, deselects or clears. Leaving Add Face drops the pending points and clears its hover candidate. |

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

  Scenario: Snap to the centreline
    Given Add Face is active with the port transom and the transom centre pending
    When I click empty stage at `x = 0.1`, `y = 24.1`
    Then the mesh has one new node at `x = 0`, `y = 24` without a mirror twin
    And the new face has its twin face spanning the starboard transom, the transom centre and the new node

  Scenario: Make a face that is its own twin
    Given Add Face is active with the port transom and the starboard transom pending
    When I click empty stage at `x = 0`, `y = 24`
    Then one face spans both transom nodes and the new centreline node
    And no twin face is made

  Scenario: Keep new nodes clear of the centreline and inside the ranges
    Given Add Face is active with no point pending
    When I move the pointer to `x = 0.2`, `y = 40`
    Then the preview shows the point at `x = 0.25`, `y = 32`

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

  Scenario: Add to the selected mesh only
    Given a model with two meshes, the lower of which alone is the remembered mesh selection
    When I activate Add Face and click where a node of each mesh overlaps
    Then the lower mesh's node is the pending point
    When I click a node of the upper mesh clear of every lower-mesh node
    Then the second point is a new position at the snapped click, not that node

  Scenario: Place a point from the keyboard
    Given Add Face is active with the Add Face stage control focused and the port wing root, at `x = -4`, `y = 13`, as the only pending point
    When I press ArrowDown four times and then Enter
    Then the second pending point is the new position `x = -4`, `y = 14`

  Scenario: Leave Add Face with a point pending
    Given Add Face is active with one new position pending and two nodes in the remembered node selection
    When I press N
    Then Select Node is active with the same two nodes selected
    And the model has no new node and no point is pending
    When I press F and then Escape
    Then the two selected nodes seeded Add Face and are then dropped as pending points, and they stay selected
```
