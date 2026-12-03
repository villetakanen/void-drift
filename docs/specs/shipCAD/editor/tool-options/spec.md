---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T19:39:13Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:18:08Z"
---

# Tool options

## Context

Tool options is the pane of the [Editor](../spec.md)'s right-docked side sheet. It shows the options of the active tool.

## Blueprint

The `Tool options` sheet occupies the [right-hand Standard dock](../../../design-system/side-sheet/spec.md#standard) and collapses to the dock's shared restore toolbar. The options pane fills the space above [Backdrop](../backdrop/spec.md), the sheet's last section. When its options overflow, the pane scrolls on its own and Backdrop stays at the bottom. The pane holds the active tool's options. Its section title matches the [active tool name](../../selection/tools/spec.md), except that Select Layer uses `Layers`.

| Active tool | Pane content |
| --- | --- |
| Select Node | [Node options](../node-selection/tool-options/spec.md). |
| Select Surface | [Surface options](../surface-selection/tool-options/spec.md). |
| Select Layer | The [Layers pane](../mesh-selection/tool-options/spec.md). |
| Color | The [mesh layer list and colormap chooser](../color/spec.md). |
| Add Face | The status line [Add Face](../add-face/spec.md#constraints) defines. |
| Remove Face | The instruction line [Remove Face](../remove-face/spec.md#blueprint) defines. |
| Split Edge | The instruction or refusal line [Split Edge](../split-edge/spec.md#aim-and-preview) defines. |

### Constraints

The option rules hold for every tool's option that edits the selected elements. The tool's own spec names its options, their steps and any exception.

| Rule | Behaviour |
| --- | --- |
| Shared selection | The pane follows the active mode and current [Selection](../../selection/spec.md) whichever workbench surface sets them. Pane inputs change the selection only as their tool specs define, and do not change the mode. |
| Value shown | With one element selected, or several that share the value, an option shows that value. With selected elements at differing values, it shows `Mixed` in place of a number and its knob sits at their mean, snapped to the option's step with halves rounding up; keyboard steps start from there. With nothing selected, the option stays in the pane, disabled and without a value. |
| Edit | Changing an option sets every selected element to the option's one value as it moves. The stage and [Previews](../../previews/spec.md) follow each change. |
| Keyboard | A range option keeps its native keys: arrow keys move by its step, and `Home` and `End` go to its limits. Those keys and `Escape` in an option change neither the mode nor the selection. Mode shortcuts still act from a range option; [Selection tools](../../selection/tools/spec.md) own the focus handoff when the mode change removes the focused option. |
| Collapsed sheet | The pane hides and returns with the sheet. On restore it shows the options for the tool and selection current at that moment. Explicit activation or reactivation of Select Layer on the rail or with `M` restores the sheet under the normal [focus handoff](../../selection/tools/spec.md#constraints), without changing the active editing layer, the remembered layer selection or its keyboard position. The shared `Restore Tool options` control also restores the sheet. |

## Scenarios

```gherkin
Feature: Tool options

  Scenario: Switch between tools
    Given Select Node is active with two nodes selected
    Then the pane is titled Select Node, holds the Node options and fills the sheet above Backdrop
    When I choose Select Surface on the rail
    Then the pane is titled Select Surface and holds the Surface options
    When I choose Select Layer on the rail
    Then the section title is Layers and the pane shows the layer list and commands
    And the pane still fills the sheet above Backdrop, which stays at the bottom
    When I choose Color on the rail
    Then the pane is titled Color and holds the mesh layer list and colormap chooser instead of the Layers commands and controls
    And Color uses the same sheet above Backdrop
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

  Scenario: Read the editing target while changing layers with Tool options collapsed
    Given Select Layer has stage focus, Hull is active and Tool options is collapsed
    When I select the fin on the stage with the keyboard
    Then the status names the fin, the stage keeps focus and Tool options stays collapsed
    When I press N
    Then Select Node offers only the fin's nodes and the status still names the fin
    And Tool options stays collapsed

  Scenario: Open Layers by changing tools with the keyboard
    Given Select Surface has stage focus, Tool options is collapsed and the remembered layer selection holds two layers
    When I press M
    Then Tool options opens on Layers with the same two layers selected
    And focus moves to the Layers on stage selector

  Scenario: Open Layers by reactivating Select Layer
    Given Select Layer is active with two layers selected and Tool options is collapsed
    When I choose Select Layer again on the rail
    Then Tool options opens on Layers with the same two layers selected
    And focus is on Select Layer in the rail
    When I collapse Tool options, focus the stage selector and press M
    Then Tool options opens on Layers with the same selection and stage focus is retained
    When I collapse Tool options again and use the shared Restore Tool options control
    Then Tool options opens on Layers with neither the selection nor the active editing layer changed
```
