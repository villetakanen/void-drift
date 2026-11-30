---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-29T17:42:26Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T17:43:24Z"
---

# Object selection

## Context

Ship designers use the [Editor](../spec.md) to select whole bodies and placed cockpits on the stage.

## Blueprint

Select Object picks whole bodies and placed production cockpits. The [Editor stage input rules](../spec.md#blueprint) apply to the object field. Clicking and hovering target the topmost drawn selectable object whose drawn shape contains the pointer. Empty areas inside a bounding box count as a miss unless another object's drawn shape is hit. Keyboard traversal can reach objects covered by others.

The editor writes the object under the pointer as the shared [Selection](../../selection/spec.md) hover candidate. It clears on a miss, when the pointer leaves the object field or when the mode changes. The stage distinguishes unselected, selected, hovered, and selected-and-hovered objects while keeping their artwork visible. It draws a separate frame around each selected object's live CAD bounding box.

Switching modes preserves the remembered object selection. A stage selection click focuses the Object stage selector. Escape there clears the selection and retains the mode and focus under the Editor rules. Escape in a focused text-entry control leaves the object selection as it was.

The stage keeps a keyboard position independently of the selected set. A stage click that selects an object moves the position to that object. Clearing the selection or deselecting an object leaves the position in place. With the Object stage selector focused, the following keys replace the selection with one object, move the position to that object and retain focus.

| Key | Object selected |
| --- | --- |
| Unmodified `ArrowRight` or `ArrowDown` | Next object from the keyboard position in source model order. |
| Unmodified `ArrowLeft` or `ArrowUp` | Previous object from the keyboard position in source model order. |
| `Home`, `End` | First or last object in that order, respectively. |
| `Enter`, `Space` | Object at the keyboard position. |

## Scenarios

```gherkin
Feature: Object selection

  Scenario: Pick the topmost object and reach the covered body by keyboard
    Given Select Object is active and a cockpit is drawn on top of a body
    And the body immediately precedes the cockpit in source model order
    When I move the pointer into their overlap
    Then only the cockpit is hovered
    When I click there without Shift
    Then only the cockpit is selected and the Object stage selector has focus
    And the stage shows the cockpit as both selected and hovered with its artwork visible
    When I press ArrowUp
    Then only the body is selected and stage focus is retained

  Scenario: Keep separate frames for multiple selected objects
    Given Select Object is active with a body selected
    When I Shift-click a placed cockpit
    Then both objects are selected and each has its own live CAD bounding-box frame
    When I Shift-click the cockpit and then Shift-click the body
    Then neither object has a selection frame and Select Object remains active

  Scenario: Miss in an empty corner of the body's bounding box
    Given Select Object is active with a body selected
    When I move the pointer into an empty corner of its bounding box clear of any other drawn object
    Then no object is hovered
    When I Shift-click there
    Then the body stays selected
    When I click the same place without Shift
    Then no object is selected

  Scenario: Reselect a cockpit after clearing the selection
    Given Select Object is active and I have just selected a cockpit by clicking it
    When I press Escape
    Then no object is selected and the Object stage selector keeps focus in Select Object
    When I press Enter or Space
    Then only that cockpit is selected and stage focus is retained
```
