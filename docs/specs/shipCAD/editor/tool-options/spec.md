---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-12-01T18:38:27Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:18:08Z"
---

# Tool options

## Context

Tool options is the pane of the [Editor](../spec.md)'s right-docked side sheet. It shows the options of the active tool.

## Blueprint

The `Tool options` sheet occupies the [right-hand Standard dock](../../../design-system/side-sheet/spec.md#standard) and collapses to the dock's shared restore toolbar. The options pane fills the space above [Backdrop](../backdrop/spec.md), the sheet's last section. When its options overflow, the pane scrolls on its own and Backdrop stays at the bottom. The pane is titled with the active tool, as [Selection tools](../../selection/tools/spec.md) define it, and holds that tool's options.

| Active tool | Pane content |
| --- | --- |
| Select Node | [Node options](../node-selection/tool-options/spec.md). |
| Select Surface | [Surface options](../surface-selection/tool-options/spec.md). |
| Select Mesh | [Mesh options](../mesh-selection/tool-options/spec.md). |
| Add Face | The status line [Add Face](../add-face/spec.md#constraints) defines. |
| Remove Face | The instruction line [Remove Face](../remove-face/spec.md#blueprint) defines. |
| Split Edge | The instruction or refusal line [Split Edge](../split-edge/spec.md#aim-and-preview) defines. |

### Constraints

The option rules hold for every tool's option that edits the selected elements. The tool's own spec names its options, their steps and any exception.

| Rule | Behaviour |
| --- | --- |
| Shared selection | The pane reads the active mode and the current [Selection](../../selection/spec.md) and changes neither. It follows them whichever workbench surface sets them. |
| Value shown | With one element selected, or several that share the value, an option shows that value. With selected elements at differing values, it shows `Mixed` in place of a number and its knob sits at their mean, snapped to the option's step with halves rounding up; keyboard steps start from there. With nothing selected, the option stays in the pane, disabled and without a value. |
| Edit | Changing an option sets every selected element to the option's one value as it moves. The stage and [Previews](../../previews/spec.md) follow each change. |
| Keyboard | A range option keeps its native keys: arrow keys move by its step, and `Home` and `End` go to its limits. Those keys and `Escape` in an option change neither the mode nor the selection. Mode shortcuts still act from a range option; [Selection tools](../../selection/tools/spec.md) own the focus handoff when the mode change removes the focused option. |
| Collapsed sheet | The pane hides and returns with the sheet. On restore it shows the options for the tool and selection current at that moment. |

## Scenarios

```gherkin
Feature: Tool options

  Scenario: Switch between tools
    Given Select Node is active with two nodes selected
    Then the pane is titled Select Node, holds the Node options and fills the sheet above Backdrop
    When I choose Select Surface on the rail
    Then the pane is titled Select Surface and holds the Surface options
    When I choose Select Mesh on the rail
    Then the pane is titled Select Mesh and holds the Mesh options
    And the pane still fills the sheet above Backdrop, which stays at the bottom
    When I choose Select Node on the rail
    Then the same two nodes are selected and the Node options show their values

  Scenario: Scroll overflowing options
    Given the active tool's options are taller than the space above Backdrop
    When I scroll the pane to its last option
    Then only the pane scrolls and Backdrop stays at the bottom of the sheet

  Scenario: Follow the selection while Tool options is collapsed
    Given Tool options is open and Select Node is active with the nose selected
    When I collapse Tool options
    Then its restore control appears in the shared toolbar and the nose remains selected on the stage
    When I click the spine node on the stage
    Then the spine node is selected and Tool options stays collapsed
    When I restore Tool options from the toolbar
    Then the pane shows the Node options with the spine node's values
```
