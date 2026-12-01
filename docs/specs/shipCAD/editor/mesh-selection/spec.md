---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-12-01T04:30:30Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T17:43:24Z"
---

# Mesh selection

## Context

Ship designers use the [Editor](../spec.md) to select whole meshes and placed cockpits on the stage.

## Blueprint

Select Mesh picks whole meshes and placed production cockpits. A cockpit is not a mesh; this mode selects both. The [Editor stage input rules](../spec.md#blueprint) apply to the mesh field. Clicking and hovering target the topmost drawn selectable mesh or cockpit whose drawn shape contains the pointer. Empty areas inside a bounding box count as a miss unless the drawn shape of another mesh or cockpit is hit. Keyboard traversal can reach meshes and cockpits covered by others.

The editor writes the mesh or cockpit under the pointer as the shared [Selection](../../selection/spec.md) hover candidate. It clears on a miss, when the pointer leaves the mesh field or when the mode changes. The stage distinguishes unselected, selected, hovered, and selected-and-hovered meshes and cockpits while keeping their artwork visible. It draws a separate frame around the live CAD bounding box of each selected mesh or cockpit that has drawn geometry. A [mesh without faces](../../model/spec.md#constraints) stays in keyboard traversal but has no hit area or frame.

Switching modes preserves the remembered mesh selection. A stage selection click focuses the Mesh stage selector. Escape there clears the selection and retains the mode and focus under the Editor rules. Escape in a focused text-entry control leaves the mesh selection as it was.

The stage keeps a keyboard position independently of the selected set. A stage click that selects a mesh or cockpit moves the position to it. Clearing the selection or deselecting one leaves the position in place. With the Mesh stage selector focused, the following keys replace the selection with one mesh or cockpit, move the position to it and retain focus.

| Key | Mesh or cockpit selected |
| --- | --- |
| Unmodified `ArrowRight` or `ArrowDown` | Next one from the keyboard position in source model order. |
| Unmodified `ArrowLeft` or `ArrowUp` | Previous one from the keyboard position in source model order. |
| `Home`, `End` | First or last one in that order, respectively. |
| `Enter` | The one at the keyboard position. Space selects nothing: it belongs to [View](../view/spec.md). |

## Scenarios

```gherkin
Feature: Mesh selection

  Scenario: Pick the topmost cockpit and reach the covered mesh by keyboard
    Given Select Mesh is active and a cockpit is drawn on top of a mesh
    And the mesh immediately precedes the cockpit in source model order
    When I move the pointer into their overlap
    Then only the cockpit is hovered
    When I click there without Shift
    Then only the cockpit is selected and the Mesh stage selector has focus
    And the stage shows the cockpit as both selected and hovered with its artwork visible
    When I press ArrowUp
    Then only the mesh is selected and stage focus is retained

  Scenario: Keep separate frames for a selected mesh and cockpit
    Given Select Mesh is active with a mesh selected
    When I Shift-click a placed cockpit
    Then both are selected and each has its own live CAD bounding-box frame
    When I Shift-click the cockpit and then Shift-click the mesh
    Then neither has a selection frame and Select Mesh remains active

  Scenario: Miss in an empty corner of the mesh's bounding box
    Given Select Mesh is active with a mesh selected
    When I move the pointer into an empty corner of its bounding box clear of any other drawn mesh or cockpit
    Then nothing is hovered
    When I Shift-click there
    Then the mesh stays selected
    When I click the same place without Shift
    Then nothing is selected

  Scenario: Reselect a cockpit after clearing the selection
    Given Select Mesh is active and I have just selected a cockpit by clicking it
    When I press Escape
    Then nothing is selected and the Mesh stage selector keeps focus in Select Mesh
    When I press Enter
    Then only that cockpit is selected and stage focus is retained
```
