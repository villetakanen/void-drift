---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-11-30T11:15:22Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:18:08Z"
---

# Node options

## Context

Node options is the content of the [Tool options](../../tool-options/spec.md) pane while Select Node is active: three sliders that set the position of the nodes selected in [Node selection](../spec.md).

## Blueprint

Node options is three [`RingSlider`](../../../../design-system/inputs/spec.md#ring-slider) controls with unit `u`, in this order.

| Slider | Edits | Step |
| --- | --- | --- |
| `X` | The node's distance from the centreline | `0.25` |
| `Y` | The node's `y` | `0.25` |
| `Z height` | The node's `z` | `0.5` |

Tool options owns how an option shows shared, `Mixed` and missing values, applies edits and handles keys. [Body shaping](../../body-shaping/spec.md) owns the ranges, symmetry, valid shape and face shading; Node options defines no geometry.

### Constraints

| Rule | Behaviour |
| --- | --- |
| Mirror twins | A node and its mirror twin share all three values, so a selected pair never reads `Mixed`. An edit moves the twin with its node, whether or not the twin is selected. |
| Centreline lock | While the selection includes a centreline node, X is disabled for the whole selection and still shows its value or `Mixed`. Y and Z height stay enabled. |
| Panel heights | [Panel flatness](../../body-shaping/panels/flatness/spec.md) can give a node a height off the `0.5` step. When every selected node shares one such height, Z height shows the exact height to two decimals, with its knob there. The first arrow key or drag step moves to the next `0.5` step in that direction; later steps are `0.5`. |
| Closest valid | When Body shaping applies the closest valid value instead of the requested one, the slider shows the value applied. |

## Scenarios

```gherkin
Feature: Node options

  Scenario: Set the height of one node
    Given Select Node is active with only the nose selected at `z = 0`
    When I move Z height to 3
    Then the nose is at `z = 3` and Z height shows 3
    And the stage shading and the previews followed the slider as it moved
    And every other node keeps its `z`, and every node keeps its `x` and `y`

  Scenario: Move a mirror twin with its node
    Given Select Node is active with only the port shoulder selected and both shoulders at `z = 0`
    When I move Z height to 2
    Then both shoulders are at `z = 2` and only the port shoulder is selected
    When I Shift-click the starboard shoulder
    Then Z height shows 2

  Scenario: Set nodes at different heights to one height
    Given Select Node is active with the nose at `z = 4` and the port shoulder at `z = 1` both selected
    Then Z height shows Mixed
    When I move Z height to 2.5
    Then the nose and both shoulders are at `z = 2.5` and Z height shows 2.5

  Scenario: Step from a mixed height with the keyboard
    Given Select Node is active with the nose at `z = 4` and the port shoulder at `z = 1` both selected
    Then Z height shows Mixed with its knob at 2.5
    When I focus Z height and press ArrowUp
    Then the nose and both shoulders are at `z = 3` and Z height shows 3

  Scenario: Step from a height a panel set
    Given Select Node is active with only the spine selected, at the height `z = 3.12` a panel gave it
    Then Z height shows 3.12
    When I focus Z height and press ArrowUp
    Then the spine is at `z = 3.5` and Z height shows 3.5
    When I press ArrowUp again
    Then the spine is at `z = 4`

  Scenario: Step down from a height a panel set
    Given Select Node is active with only the spine selected, at the height `z = 3.12` a panel gave it
    When I focus Z height and press ArrowDown
    Then the spine is at `z = 3`

  Scenario: Select no node
    Given Select Node is active with no node selected
    Then X, Y and Z height are in the Tool options pane in that order, disabled and without values
    When I click a mirrored node at `z = 1.5` on the stage
    Then all three are enabled and Z height shows 1.5

  Scenario: Set X on one shoulder
    Given Select Node is active with only the port shoulder selected and both shoulders 14 from the centreline
    Then X shows 14
    When I move X to 10
    Then the port shoulder is at `x = -10` and the starboard shoulder at `x = 10`
    And both keep their `y` and `z`, and only the port shoulder is selected
    When I Shift-click the starboard shoulder
    Then X shows 10

  Scenario: Set Y on a mirrored pair
    Given Select Node is active with only the port wing tip selected and both wing tips at `y = 13`
    When I move Y to 15
    Then both wing tips are at `y = 15` and keep their distance from the centreline

  Scenario: Lock X for a centreline node
    Given Select Node is active with only the nose selected
    Then X is disabled and shows 0 while Y and Z height are enabled
    When I Shift-click the port shoulder, 14 from the centreline
    Then X is disabled and shows Mixed
    When I Shift-click the nose
    Then X is enabled and shows 14

  Scenario: Apply the closest valid position
    Given Select Node is active with only the port wing root selected, 4 from the centreline
    And both wing tips are 7 from the centreline at the wing roots' `y`
    When I click the X track at 9
    Then both wing roots are 6.75 from the centreline and X shows 6.75
    And every face remains visible
    When I select only the port transom, focus X and press Home
    Then both transoms are 0.25 from the centreline on their own sides and X shows 0.25

  Scenario: Set nodes at different positions to one distance
    Given Select Node is active with the port shoulder at `x = -14`, `y = 0` and the port wing tip at `x = -7`, `y = 13` both selected
    Then X shows Mixed with its knob at 10.5 and Y shows Mixed with its knob at 6.5
    When I move X to 9
    Then both shoulders and both wing tips are 9 from the centreline
    And X shows 9 and Y still shows Mixed

  Scenario: Apply the closest valid shared value to a mixed selection
    Given Select Node is active with the port wing root 4 and the port shoulder 14 from the centreline both selected
    And both wing tips are 7 from the centreline at the wing roots' `y`
    When I move X to 9
    Then both wing roots and both shoulders are 6.75 from the centreline and X shows 6.75

  Scenario: Step X and Y from the keyboard
    Given Select Node is active with only the port shoulder selected at `x = -14`, `y = 0`
    When I focus X and press ArrowUp
    Then both shoulders are 14.25 from the centreline
    When I focus Y and press ArrowDown
    Then both shoulders are at `y = -0.25`

  Scenario: Operate Z height from the keyboard
    Given Select Node is active with one node selected at `z = 0` and Z height focused
    When I press ArrowUp
    Then the node is at `z = 0.5`
    When I press ArrowDown twice
    Then the node is at `z = -0.5`
    When I press End and then ArrowUp
    Then the node is at `z = 12`
    When I press Home
    Then the node is at `z = -12`
```
