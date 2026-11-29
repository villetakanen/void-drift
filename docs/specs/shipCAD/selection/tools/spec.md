---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-11-29T14:20:02Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T14:20:50Z"
---

# Selection tools

## Context

Ship designers choose whether they are working on a model's nodes, surfaces or whole objects in [ShipCAD](../../spec.md), from the tool rail or the keyboard, without losing what they had selected in the other two.

## Blueprint

The selection tools are one feature: three mode tools that each do one thing to the [Selection](../spec.md) model, which is to call its Set mode operation. Activating a tool changes no kind's selection, so the current selection becomes whatever the model remembers for that mode, including nothing.

| Order | Tool | Mode set | Shortcut |
| --- | --- | --- | --- |
| 1 | Select Node | Select Node, active in the [opening selection](../../spec.md#constraints) | `N` |
| 2 | Select Surface | Select Surface | `S` |
| 3 | Select Object | Select Object | `O` |

What the designer can select, edit and inspect once a mode is active belongs to the spec of the tool that works in that mode, today [Body authoring](../../body-authoring/spec.md). That includes stage gestures, hover, clearing the selection and any reaction of its own to a mode change.

### Architecture

| Part | Responsibility |
| --- | --- |
| [Selection](../spec.md) | Records the active mode and remembers a selection per kind. Defines Set mode. |
| [Toolbar controls](../../../factory/design-system/toolbar/spec.md) | Own the grouped surface, the rail's exclusive checked state, rail navigation, hints and feedback. |
| ShipCAD editor | Places one Toolbar surface in the left dock holding the selection tools as a single rail named Selection mode, so a later tool group joins the surface as a separate rail. Supplies each tool's name, icon, availability, checked state and advertised shortcut; binds the shortcuts; hands focus off after activation. |

The rail's checked tool is read from the model's active mode. Whichever workbench surface sets the mode, the rail shows it.

Each icon is crisp inline geometric SVG drawn in the editor; ShipCAD loads no icon font.

### Constraints

| Boundary | Rule |
| --- | --- |
| One effect | Activation from the rail or a shortcut calls Set mode and no other selection operation. An empty remembered selection stays empty. |
| Re-activation | Activating the tool whose mode is already active changes neither the mode nor any selection. |
| Shortcuts | With Keys on, `N`, `S` and `O` activate their tool from anywhere in the window, in either letter case. |
| Shortcut skips | A shortcut does nothing when the key event targets a text-entry control (an input other than range, button, checkbox or radio; a textarea; a select; contenteditable content), when Ctrl, Meta or Alt is held, when the key is auto-repeating, or when its tool is unavailable. Range, button, checkbox and radio inputs do not block it. |
| Keys | The Keys toggle starts on. Turning it off stops shortcut dispatch and removes the shortcuts from the rail hints and the tools' accessible shortcut metadata. It changes neither the active mode nor any selection, and the rail still activates tools. [Body authoring](../../body-authoring/spec.md) places the toggle. |
| Focus handoff | After activation: if focus was in the rail, it is on the chosen tool; if focus was on a stage control, it moves to the chosen mode's stage control; anywhere else, focus stays where it was. |

## Scenarios

```gherkin
Feature: Selection tools

  Scenario: Open on Select Node
    Given no mode has been chosen
    When the editor opens with ShipCAD's opening selection
    Then the Selection mode rail lists Select Node, Select Surface and Select Object in that order with Select Node checked

  Scenario: Switch modes from the rail and the keyboard
    Given Select Node is active with Keys on
    When I choose Select Surface on the rail
    Then Select Surface alone is active and checked
    When I press o
    Then Select Object alone is active and checked
    When I press N
    Then Select Node alone is active and checked

  Scenario: Return to what was selected in a mode
    Given Select Surface is active with two faces selected
    When I activate Select Object and then Select Surface
    Then the same two faces are the current selection

  Scenario: Activate a mode with nothing remembered
    Given Select Node is active and no face or object is selected
    When I activate Select Surface
    Then Select Surface is active and no face is selected
    When I activate Select Object
    Then Select Object is active and no object is selected

  Scenario: Re-activate the active tool
    Given Select Object is active and the selection has been cleared
    When I activate Select Object again on the rail or press O
    Then Select Object remains active and no object is selected

  Scenario: Follow a mode set from another surface
    Given Select Node is checked on the rail
    When another workbench surface sets the mode to Select Surface
    Then the rail shows Select Surface checked

  Scenario: Skip shortcuts that are not meant for the tools
    Given Select Node is active with Keys on
    When I press S in a text input, a select or contenteditable content
    Then Select Node remains active
    When I press S with Ctrl, Meta or Alt held
    Then Select Node remains active
    When I press S with a range input focused
    Then Select Surface is active
    When I hold N until it repeats and choose Select Object on the rail while still holding it
    Then Select Object remains active

  Scenario: Turn Keys off
    Given Select Surface is active with Keys on and one face selected
    When I turn Keys off
    Then the rail hints and the tools' shortcut metadata show no shortcut
    And Select Surface remains active with the same face selected
    When I press N, S or O outside a text input
    Then the active mode does not change
    When I choose Select Object on the rail
    Then Select Object is active

  Scenario: Hand focus to the chosen tool or stage control
    Given Keys is on
    When I press S while a rail tool has focus
    Then focus is on Select Surface in the rail
    When I press N while the Select Surface stage control has focus
    Then focus is on the Select Node stage control
    When I press O while an inspector control that accepts shortcuts has focus
    Then focus stays on that inspector control
```
