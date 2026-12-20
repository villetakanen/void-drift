---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T04:08:54Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T04:10:12Z"
---

# Panel flatness

## Context

A [panel](../spec.md) holds its faces in one plane, but its nodes are still moved one at a time, and one node can belong to several panels. Panel flatness is the rule that decides which other heights change when a node moves or faces are linked, so that every panel stays flat. It makes the same choice throughout a drag, which keeps the result predictable, and it refuses a link that no set of heights inside the height range can satisfy.

## Blueprint

Panel flatness adjusts heights only, after every edit of a node's position and every Link. [Panels](../spec.md) owns what a panel is, the Link and Unlink commands and the plane a new panel takes.

| Rule | Behaviour |
| --- | --- |
| Flatness | After every link and every edit, each panel's nodes lie in its plane and every node is within [Body shaping](../../spec.md)'s ranges. |
| Plan | Panels change heights only. A link or a panel adjustment never changes a node's `x` or `y`. |
| Edge locks | A locked node's height follows its anchors, including when Link or a panel adjustment changes an anchor height. It is not independently adjustable. If both anchors lie in a panel's plane, the locked node is already on that plane at every slide ratio. If the node belongs to another panel, that panel still requires it to lie in its plane. |
| Height edit | An edit that sets `z` pins the edited nodes and their mirror twins at the value applied. Other panel nodes move in `z`, as few as possible, to keep every panel flat. |
| X or Y edit | The edited free nodes take the plan position applied and the height their panel's plane has there. Other nodes move only to follow edge locks or when another panel through a moved node requires it. The shoulder drag is such an edit. |
| Slide | The locked nodes take their interpolated `x`, `y` and `z` at the applied ratio. Keep all panels flat under the same constraints as other position edits; do not set a locked node's height independently to fit a plane. |
| Shared nodes | An adjustment that moves a node of another panel adjusts that panel as well. |
| Exact heights | A height a link or a panel adjustment gives a node is the plane's exact height at that node, free of the direct edit step. A height the designer sets stays on step. |
| Conflict | An edit that the panels, ranges, symmetry and plan limits cannot all accept applies the closest valid on-step value under Body shaping's [Valid shape](../../spec.md#blueprint) rule. |
| Levelled link | A link that makes a panel its own twin is the exception to Link's first-selected plane: the panel takes that plane with its across-ship slope removed (`a = 0`). Heights on the centreline and the fore-and-aft tilt stay; outboard nodes move in `z`. |
| Refused link | A link that cannot leave every panel flat with every node inside the ranges and every edge lock satisfied, counting the adjustments it causes in other panels, is refused: no panel is made and the model is unchanged. [Surface options](../../../surface-selection/tool-options/spec.md) reports the refusal. |

### Constraints

When several results keep every panel flat, the adjustment takes the one this order prefers.

1. Fewest nodes other than the edited ones change height, counting each mirror twin.
2. The largest of their height changes is the smallest.
3. The earliest node in the model's stable node order on which the remaining results differ stays where it is.

The order ignores the ranges, so the same nodes move throughout a drag. The edit then applies the closest on-step value at which that result is within the ranges, so it may stop at a limit that a different choice of nodes would pass.

## Scenarios

```gherkin
Feature: Panel flatness

  Scenario: Level a panel that is linked with its own twin
    Given the seeded model with the spine at `z = 3` and every other node at `z = 0`
    And the port face spanning the shoulder and the wing tip is selected first and its starboard twin second
    When I choose Link
    Then the two faces are one panel that is its own twin
    And the spine stays at `z = 3`, both shoulders are at `z = 3` and both wing tips at `z = 1.5`

  Scenario: Refuse a link that would leave the height range
    Given the seeded model with the nose at `z = 64`, the spine at `z = -32` and every other node at `z = 0`
    And the face spanning the nose and the port shoulder is selected first and the face spanning the port shoulder and the port wing tip second
    When Tool options shows the Surface options for a link whose plane would put the wing tips at `z = -68`
    Then Link is blocked with its explanation and cannot be chosen
    And no panel exists and no node has moved

  Scenario: Raise a node of a panel
    Given the seeded model at `z = 0` with the nose-to-shoulder and shoulder-to-wing-tip faces linked on each side
    When I set the nose to `z = 6` in Node options
    Then the nose is at `z = 6` and the spine has risen to `z = 3.12`
    And the shoulders and wing tips stay at `z = 0` and both panels are flat

  Scenario: Adjust a second panel through a shared node
    Given the seeded model at `z = 0` with the nose-to-shoulder and shoulder-to-wing-tip faces linked on each side
    And the wing-root-to-transom and transom-to-transom-centre faces linked on each side
    When I set the nose to `z = 6` in Node options
    Then the spine and the transom centre are at `z = 3.12`
    And the shoulders, wing tips, wing roots and transoms stay at `z = 0` and all four panels are flat

  Scenario: Stop a height edit where a panel node reaches the limit
    Given the seeded model at `z = 0` with the nose-to-shoulder and shoulder-to-wing-tip faces linked on each side
    And only the spine is selected with Z height focused
    When I press End
    Then the spine is at `z = 33.25` and Z height shows 33.25
    And the nose is on the panels' plane between `z = 63.75` and `z = 64`

  Scenario: Move a panel node in plan
    Given the nose-to-shoulder and shoulder-to-wing-tip faces are linked on each side in the plane `z = -0.25y`, with both wing tips at `y = 13`, `z = -3.25`
    When I set the port wing tip to `y = 15` in Node options
    Then both wing tips are at `y = 15`, `z = -3.75`
    And no other node has moved

  Scenario: Move a locked node onto the Link plane through its anchors
    Given a flat panel at `z = 0` holds a split edge with both anchors in the panel
    And I select a face at `z = 2` first and that panel second, with no other panel constraining their nodes
    When I choose Link
    Then both anchors and the locked node rise to `z = 2` without changing the slide ratio
    And the new panel is flat

  Scenario: Tilt a panel that spans the centreline
    Given the seeded model at `z = 0` with the port and starboard faces spanning the nose and a shoulder linked into one panel
    When I set the port shoulder to `z = 2` in Node options
    Then both shoulders and the spine are at `z = 2` and the nose stays at `z = 0`
    And the panel is level across the ship
```
