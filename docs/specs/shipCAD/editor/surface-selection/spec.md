---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-11-30T11:13:11Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:18:08Z"
---

# Surface selection

## Context

Ship designers use the [Editor](../spec.md) to select individual triangular faces or sets of faces while inspecting their shading.

## Blueprint

Select Surface picks triangular faces. The [Editor stage input rules](../spec.md#blueprint) apply to the surface field. Clicking and hovering both target the topmost drawn selectable face at the pointer, including where faces overlap or share an edge. Keyboard traversal can reach faces covered by others.

As the pointer moves, the editor writes the hit face as the shared [Selection](../../selection/spec.md) hover candidate. The candidate clears on a miss, on leaving the surface field, or on leaving Select Surface. The stage distinguishes unselected, selected, hovered, and selected-and-hovered faces while keeping their shading visible.

Switching modes preserves the remembered face selection. Mirrored faces can be selected independently under Selection. A stage selection click focuses the surface selector, which owns the stage Escape action. When an text-entry control has focus, Escape in that control leaves the face selection as it was.

The stage keeps a keyboard position independently of the selected set. A stage click that selects a face moves the position to that face. Clearing or deselecting a face leaves the position in place. The [Editor stage input rules](../spec.md#blueprint) set the traversal order. The following keys with the stage selector focused replace the current surface selection with one face and retain focus.

| Key | Face selected |
| --- | --- |
| Unmodified `ArrowRight` or `ArrowDown` | Next face from the keyboard position in that order. |
| Unmodified `ArrowLeft` or `ArrowUp` | Previous face from the keyboard position in that order. |
| `Home`, `End` | First or last face, respectively. |
| `Enter`, `Space` | Face at the keyboard position. |

Keyboard selection moves the position to the face selected.

The faces of a [panel](../body-shaping/panels/spec.md) are selected together. A unit is a face that belongs to no panel, or all the faces of one panel. Wherever this spec or the Editor stage input rules select, toggle, traverse or hover a face, they act on that face's unit. [Surface options](tool-options/spec.md) holds the Link and Unlink commands for the selected faces.

| Panel rule | Behaviour |
| --- | --- |
| Selection | The shared Selection still holds faces. Selecting a panel adds a reference to each of its faces, in model face order; deselecting it removes them all. A face inside a panel cannot be selected on its own; Unlink is the way back to its single faces. |
| Twin panel | Selecting a panel leaves its twin panel unselected. A panel that is its own twin is one unit holding the faces of both sides. |
| Hover | The hover candidate stays the one face under the pointer. The stage shows every face of that face's panel as hovered. |
| Keyboard | A panel is one stop in the traversal order, at the place of its first face in model face order; its other faces are skipped. The keyboard position rests on that stop. |
| Inner edges | The stage draws each edge shared by two faces of one panel dashed, whichever of the unselected, selected and hovered states the panel is in. Every other face edge stays solid. |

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

  Scenario: Escape from an text-entry control
    Given Select Surface is active with two faces selected and an text-entry control focused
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
