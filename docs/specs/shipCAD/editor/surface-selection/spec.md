---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T04:48:22Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:18:08Z"
---

# Surface selection

## Context

Ship designers use the [Editor](../spec.md) to select individual triangular faces or sets of faces while inspecting their shading.

## Blueprint

Select Surface and [Remove Face](../remove-face/spec.md) share stage face targeting and grouping.

### Stage face targeting

Pointer movement and clicks hit-test their own position against the [active mesh](../spec.md#active-editing-layer)'s faces; a click never relies on the previous hover. The topmost drawn selectable face at that position wins, including where faces overlap or share an edge. On pointer movement, that individual face becomes the shared [Selection](../../selection/spec.md) hover candidate. Clear the candidate on a miss or when the pointer leaves the surface field. A stage click gives focus to the active tool's stage control and supplies the hit face, if any, as its candidate.

Both tools target the hit face's unit: one face if it belongs to no [panel](../body-shaping/panels/spec.md), or all the faces of its panel. Distinct twin panels are separate units. A self-twin panel is one unit holding the faces of both sides.

Each unit of the active mesh is one keyboard stop at the place of its first face in model face order; skip its other faces. Keyboard traversal can reach occluded units. The following keys act unmodified with the active tool's stage control focused and retain focus on it. They identify a target; the active tool defines what targeting does.

| Key | Target |
| --- | --- |
| `ArrowRight` or `ArrowDown` | Next stop from the keyboard position. |
| `ArrowLeft` or `ArrowUp` | Previous stop from the keyboard position. |
| `Home`, `End` | First or last stop, respectively. |
| `Enter` | Stop at the keyboard position. |

Space targets nothing: it belongs to [View](../view/spec.md).

### Select Surface

The [Editor stage input rules](../spec.md#blueprint) apply to the surface field. The stage distinguishes unselected, selected, hovered, and selected-and-hovered faces while keeping their shading visible. Leaving Select Surface clears its hover candidate. Switching modes on the same layer preserves the remembered face selection. Mirrored faces can be selected independently under Selection. The surface selector owns the stage Escape action; Escape in a focused text-entry control leaves the face selection as it was.

The stage keeps a keyboard position independently of the selected set. A stage click that selects a face moves the position to its stop. Clearing or deselecting a face leaves the position in place. Both traversal and activation keys replace the current surface selection with the targeted unit and move the keyboard position to that stop.

Select Surface applies the Editor's selection and toggle gestures and its stage hover marking to the hit face's unit. [Surface options](tool-options/spec.md) holds the Link and Unlink commands for the selected faces.

| Panel rule | Behaviour |
| --- | --- |
| Selection | The shared Selection still holds faces. Selecting a panel adds a reference to each of its faces, in model face order; deselecting it removes them all. A face inside a panel cannot be selected on its own; Unlink is the way back to its single faces. |
| Twin panel | Selecting a panel leaves its distinct twin panel unselected. |
| Hover | The hover candidate stays the one face under the pointer. The stage shows every face of that face's panel as hovered. |
| Inner edges | The stage draws each edge shared by two faces of an active mesh panel dashed, whichever of the unselected, selected and hovered states the panel is in. Every other editing edge on the active mesh stays solid. |

## Scenarios

```gherkin
Feature: Surface selection

  Scenario: Clear and reselect a face without leaving Surface mode
    Given Surface mode has a selected face and the stage has focus while the pointer hovers a rail tool
    When I press Escape
    Then the stage clears the face selection
    And Select Surface remains active and the surface selector keeps focus
    When I press ArrowRight on the stage
    Then the face after the last active face is selected and stage focus is retained

  Scenario: Pick the topmost face on a shared edge
    Given two selectable faces share an edge in Select Surface
    When I move the pointer onto their shared edge
    Then only the face drawn on top is shown as hovered
    When I click there without Shift
    Then only that face is selected and the surface selector has focus

  Scenario: Toggle mirrored faces independently
    Given Select Surface is active with only a port face selected
    When I Shift-click its starboard twin
    Then both faces are selected
    When I Shift-click each face again
    Then no face is selected and Select Surface remains active

  Scenario: Miss every face
    Given Select Surface is active with two faces selected
    When I Shift-click away from all faces
    Then both faces remain selected and no face is hovered
    When I click the same place without Shift
    Then no face is selected

  Scenario: Hover a selected face and leave the field
    Given Select Surface is active with a face selected
    When I move the pointer over that face
    Then the face is shown as both selected and hovered and its shading remains visible
    When I move the pointer out of the surface field
    Then no face is hovered and the face remains selected

  Scenario: Escape from a text-entry control
    Given Select Surface is active with two faces selected and a text-entry control focused
    When I press Escape in that control
    Then both faces remain selected

  Scenario: Select a panel as one unit
    Given Select Surface is active with one unlinked port face selected
    And two other port faces sharing an edge are a panel
    Then the panel's shared edge is dashed and every other face edge is solid
    When I move the pointer over one face of the panel
    Then both of its faces are shown as hovered
    When I Shift-click that face
    Then the first face and both faces of the panel are selected
    And no face of the twin panel is selected and the shared edge is still dashed
    When I Shift-click the other face of the panel
    Then only the first face is selected
    When I click a face of the panel without Shift and the panel is then unlinked
    Then the same two faces are selected and their shared edge is solid
    When I click one of them without Shift
    Then only that face is selected

  Scenario: Traverse a panel as one stop
    Given the second and fourth faces in model face order are a panel
    And the first face is selected and the stage selector has focus
    When I press ArrowRight
    Then both faces of the panel are selected
    When I press ArrowRight twice
    Then the third face and then the fifth face is selected alone
    When I press ArrowLeft twice
    Then both faces of the panel are selected again
```
