---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-29T16:40:50Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T16:42:03Z"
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
```
