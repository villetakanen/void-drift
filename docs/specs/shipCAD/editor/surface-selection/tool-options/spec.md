---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-11-30T11:15:22Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:18:08Z"
---

# Surface options

## Context

Surface options is the content of the [Tool options](../../tool-options/spec.md) pane while Select Surface is active. It holds the Link and Unlink commands, which make and remove panels from the faces selected in [Surface selection](../spec.md).

## Blueprint

Surface options is two command buttons from the Design System's [Actions](../../../../design-system/actions/spec.md), in this order. [Panels](../../body-shaping/panels/spec.md) owns what a panel is and what each command does to the model; Surface options defines no geometry.

| Command | Available when |
| --- | --- |
| `Link` | Two or more faces are selected, they are not already all in one panel, and [Panel flatness](../../body-shaping/panels/flatness/spec.md) would not refuse the link. |
| `Unlink` | At least one selected face belongs to a panel. |

An unavailable command stays in the pane, shown as unavailable. When a refused link is the only reason Link is unavailable, Link shows the Actions error-blocked state with the visible explanation `These faces can't share a plane within the height range.`; it cannot be chosen, so the model stays as it is. Link needs two selected units, which today only Shift-click on the stage can select; keyboard multi-selection is deferred. The commands have no value, so Tool options' Value shown and Edit rules do not apply to them; its Shared selection, Keyboard and Collapsed sheet rules do. Choosing a command changes the model at once; the stage and the [Previews](../../../previews/spec.md) follow.

## Scenarios

```gherkin
Feature: Surface options

  Scenario: Offer Link for two or more faces
    Given Select Surface is active with no face selected and no panel in the model
    Then Link and Unlink are in the Tool options pane in that order, both unavailable
    When I click a face on the stage
    Then both commands are still unavailable
    When I Shift-click a second face
    Then Link is available and Unlink is unavailable

  Scenario: Link and unlink the selected faces
    Given Select Surface is active with two faces selected and no panel in the model
    When I choose Link
    Then the two faces are a panel and both stay selected
    And Link is unavailable and Unlink is available
    When I choose Unlink
    Then the panel is removed and both faces stay selected
    And Link is available and Unlink is unavailable

  Scenario: Follow the selection
    Given Select Surface is active and two faces are a panel
    When I click one of them on the stage
    Then both faces are selected, Unlink is available and Link is unavailable
    When I Shift-click a face outside the panel
    Then Link and Unlink are both available
    When I click a face that belongs to no panel
    Then both commands are unavailable

  Scenario: Block a refused link
    Given Select Surface is active with two faces selected whose link would put a node below `z = -12`
    Then Link is shown blocked with the explanation These faces can't share a plane within the height range.
    When I try to choose Link
    Then no panel is made and no node moves
    When I Shift-click one of the two faces
    Then Link is unavailable without the blocked state or the explanation
```
