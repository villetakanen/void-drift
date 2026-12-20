---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T04:59:27Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T05:01:17Z"
---

# Node options

## Context

Node options is the content of the [Tool options](../../tool-options/spec.md) pane while Select Node is active: controls for positioning the nodes selected in [Node selection](../spec.md), including nodes constrained to an edge.

## Blueprint

Node options holds these [`RingSlider`](../../../../design-system/inputs/spec.md#ring-slider) controls in order, followed by an [Actions](../../../../design-system/actions/spec.md) command button named `Unlock`. All stay in the pane when unavailable.

| Slider | Edits | Unit | Step |
| --- | --- | --- | --- |
| `X` | The node's distance from the centreline | `u` | `0.25` |
| `Y` | The node's `y` | `u` | `0.25` |
| `Z height` | The node's `z` | `u` | `0.25` |
| `Slide` | `t * 100`, from `5` to `95` inclusive | `%` | `5` |

[Body shaping](../../body-shaping/spec.md) owns the ranges, symmetry, valid shape, face shading and [Slide and Unlock edits](../../body-shaping/spec.md#edge-locked-nodes); Node options defines no geometry.

### Constraints

| Rule | Behaviour |
| --- | --- |
| Mirror twins | A node and its mirror twin share X, Y, Z height and, when locked, Slide, so a selected pair never reads `Mixed`. An edit applies to the twin whether or not it is selected. |
| Centreline lock | While the selection includes a centreline node, X is disabled for the whole selection and still shows its value or `Mixed`. A centreline node alone does not disable Y or Z height. |
| Edge lock | With any edge-locked node selected, disable X, Y and Z height for the whole selection but keep their readouts. Enable Slide only for a non-empty selection of locked nodes; otherwise show it disabled without a value. Enable Unlock when any selected node is locked. Choosing it releases all selected locks and their twins' locks without moving nodes or changing selection. |
| Off-step values | [Panel flatness](../../body-shaping/panels/flatness/spec.md) can leave Z height off-step, and Unlock can leave any coordinate off-step. Show the common off-step value rather than rounding it to a step (show Z height to two decimals). Slide shows the common percentage as a whole number or with decimals as needed. Place the knob at the value, or at the nearer limit if an existing ratio is outside the Slide control's range. From a common off-step value, the first arrow or drag step takes the next in-range step in that direction, if one exists; later steps use the control's normal increment. |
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
    Then the nose and both shoulders are at `z = 2.75` and Z height shows 2.75

  Scenario: Step from a height a panel set
    Given Select Node is active with only the spine selected, at the height `z = 3.12` a panel gave it
    Then Z height shows 3.12
    When I focus Z height and press ArrowUp
    Then the spine is at `z = 3.25` and Z height shows 3.25
    When I press ArrowUp again
    Then the spine is at `z = 3.5`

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

  Scenario: Slide a locked node without selecting its twin
    Given only an edge-locked node at `t = 0.30` is selected in Select Node
    Then X, Y and Z height are disabled and Slide shows 30%
    When I focus Slide and press ArrowUp
    Then Slide shows 35% and both twins are at `t = 0.35` on their own anchor segments
    And only the original node is selected

  Scenario: Unlock from a mixed selection without moving a node
    Given one edge-locked node and one free outboard node are selected in Select Node
    Then all four sliders are disabled and Unlock is available
    When I choose Unlock
    Then neither selected node moves and both stay selected
    And the locked node and its twin lose their locks
    And X, Y and Z height are enabled if neither selected node is on the centreline

  Scenario: Step a free node onto the X grid after Unlock
    Given only an outboard edge-locked node at a distance of 2.1 from the centreline is selected in Select Node
    When I choose Unlock
    Then X shows 2.1 without moving the node
    When I focus X and press ArrowUp
    Then the node and its twin are 2.25 from the centreline if that position is valid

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

  Scenario: Enter a height and return to deck
    Given a selected free shoulder pair at deck height
    When I enter 18.25 WU directly in Z height
    Then both shoulders reach 18.25 WU
    When I set Z height back to 0
    Then both shoulders return to deck

  Scenario: Operate Z height from the keyboard
    Given Select Node is active with one node selected at `z = 0` and Z height focused
    When I press ArrowUp
    Then the node is at `z = 0.25`
    When I press ArrowDown twice
    Then the node is at `z = -0.25`
    When I press End and then ArrowUp
    Then the node is at `z = 64`
    When I press Home
    Then the node is at `z = -64`

  Scenario: Read a node's rise on the bow-up stage
    Given a roof section has a ridge 4 WU above its baseline
    When I select the ridge node
    Then Node options shows a rise of 4 WU with a visual cue identifying the section and its baseline
    And the main stage stays bow-up
    When I raise the ridge another 1 WU with the baseline fixed
    Then the cue follows the edit and the rise reads 5 WU
    When I export the design
    Then the export omits the cue and rise readout

  Scenario: Compare adjacent planes at a shared ridge
    Given a ridge node at 6 WU joins a roof section with a baseline at 2 WU and a bevel with a baseline at 5 WU
    And two linked faces form the roof section
    When I select the ridge node
    Then Node options shows both planes together, with a cue identifying each section and its baseline
    And the roof has one rise readout of 4 WU across its linked faces
    And the bevel has its own rise readout of 1 WU
```
