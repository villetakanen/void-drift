---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T04:48:22Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T16:29:54Z"
---

# Node selection

## Context

Ship designers use the [Editor](../spec.md) to locate and select individual model vertices or sets of vertices.

## Blueprint

Select Node shows the [active mesh](../spec.md#active-editing-layer)'s vertices on the stage, including the nose, both shoulders and the spine vertex where present. Mirrored nodes can be selected independently under [Selection](../../selection/spec.md).

The [Editor stage input rules](../spec.md#blueprint) apply to the node field. Clicking and hovering both target the topmost drawn selectable node whose hit area contains the pointer. A click without a node hit counts as a miss even inside a face. Arrow keys traverse the active mesh's vertices in source model order, including nodes covered by other artwork.

As the pointer moves, the editor writes the hit node as the shared hover candidate. The stage distinguishes unselected, selected, hovered, and selected-and-hovered nodes. The candidate clears on a miss, on leaving the node field, or on leaving Select Node. Switching modes on the same layer preserves the remembered node selection.

The node stage selector owns the stage Escape action. [Node options](tool-options/spec.md) edit the selected nodes' positions; Escape in one of them leaves the node selection as it was. [Selection tools](../../selection/tools/spec.md) govern mode shortcuts and focus handoff.

## Scenarios

```gherkin
Feature: Node selection

  Scenario: Select one of the mirrored shoulders
    Given Select Node is active
    When I click the port shoulder node on the stage
    Then only the port shoulder node is selected

  Scenario: Toggle nodes down to an empty selection
    Given Select Node is active with only the port shoulder selected
    When I Shift-click its starboard twin
    Then both shoulders are selected
    When I Shift-click the port shoulder and then Shift-click the starboard shoulder
    Then no node is selected and Select Node remains active

  Scenario: Replace a multiple selection
    Given Select Node is active with two nodes selected
    When I click a third node without Shift
    Then only the third node is selected and the node stage selector has focus

  Scenario: Pick the topmost of two overlapping nodes
    Given two selectable node hit areas overlap in Select Node
    When I move the pointer into the overlap closer to the centre of the node drawn underneath
    Then only the node drawn on top is shown as hovered
    When I click there without Shift
    Then only that node is selected

  Scenario: Miss the nodes inside a face
    Given Select Node is active with two nodes selected
    When I Shift-click inside a face away from all nodes
    Then the same two nodes remain selected
    When I click the same place without Shift
    Then no node is selected

  Scenario: Hover a selected node and leave the field
    Given Select Node is active with the nose selected
    When I move the pointer over the nose
    Then the nose is shown as both selected and hovered
    When I move the pointer over another node
    Then only that other node is hovered and the nose remains selected
    When I move the pointer out of the node field
    Then no node is hovered and the nose remains selected

  Scenario: Clear from the node stage
    Given Select Node is active with two nodes selected and the node stage selector focused
    When I press Escape
    Then no node is selected
    And Select Node remains active and the node stage selector keeps focus

  Scenario: Escape from a Node options slider
    Given Select Node is active with two nodes selected and the Z height slider focused
    When I press Escape in that slider
    Then both nodes remain selected
```
