---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T04:48:22Z"
verified: []
---

# Split Edge

## Context

To angle a new triangle off the side of a flat plate, a designer needs a node partway along its boundary without putting a kink in that boundary. Split Edge gives [Add Face](../add-face/spec.md) a node to build from. An edge lock lets that node slide along the straight 3D edge, and [Panels](../body-shaping/panels/spec.md) keep the original surface reading as one flat polygon rather than showing the cuts through it.

## Blueprint

Split Edge is a Build tool. [Selection tools](../../selection/tools/spec.md) owns its rail position, `E` shortcut, Select Node backing mode and focus handoff. Split Edge owns [Editor](../spec.md) stage input while active and is available only when the [active editing mesh](../spec.md#active-editing-layer) has faces.

### Aim and preview

An edge is the unordered pair of node identities on one side of a face. Its mirror edge uses the twin nodes, with a centreline node standing for itself. Aim is local to the tool: an edge is not a [Selection](../../selection/spec.md) element or hover candidate.

Pointer aim uses [Surface selection's](../surface-selection/spec.md#stage-face-targeting) active-mesh hit order, not its panel grouping. If the pointer is over a face of the active mesh, test the nearest edge of its topmost face there. Otherwise test the nearest edge of its topmost face with an edge within the tolerance. An edge is a hit only within a fixed tolerance in CSS px, measured to the projected segment in the current [View](../view/spec.md). Measure to the geometry even when the edge is internal to a panel and its line is not drawn. Break distance ties in the hit face's stored winding order. Re-hit-test on click rather than relying on hover. After a view change, pointer aim follows the point now under the pointer; keyboard aim stays on its edge.

| Stage input | Effect |
| --- | --- |
| Pointer movement or exit | Movement replaces keyboard aim, even on a miss. Leaving the stage clears pointer aim. |
| Click | Focus the stage control. Split the hit edge at the position the click aims at, regardless of Shift. A miss clears aim and changes no model or remembered selection. |
| Unmodified `ArrowRight` or `ArrowDown` | Aim at the next edge, or the first without aim. |
| Unmodified `ArrowLeft` or `ArrowUp` | Aim at the previous edge, or the last without aim. |
| Unmodified `Enter` | Split the keyboard-aimed edge; ignore key repeats. Space belongs to View. |
| `Escape` | Clear aim without editing or leaving Split Edge. |

Keyboard input applies with the Split Edge stage control focused and keeps focus there. Traverse the active mesh's faces in model order and each face's edges in stored winding order, visiting each edge once at its first occurrence. Stop at the ends. Keyboard aim can reach occluded edges. Losing stage focus clears keyboard aim; leaving the tool or completing a split clears aim. Aim and preview are stage state, not draft or export data.

Aim at the point nearest the pointer on the edge in plan, or the midpoint of the aimed edge for keyboard aim. Choose anchor order from the edge's first occurrence in traversal, using the earlier of the two edges when there is a distinct mirror edge. An edge with two free endpoints uses its endpoints in that order. A sub-edge with a locked endpoint uses that endpoint's ordered anchors; both endpoints must lie on that anchor segment. If both endpoints have locks, reuse their common anchor pair in the order stored on the first endpoint. Never anchor to a locked node. Use the same `t` with the mirrored anchors in the same order for the distinct twin, as [Model](../../model/spec.md#edge-locks) defines.

Measure the endpoint ratios and the aimed ratio along the ordered anchors. The new ratio is the nearest `0.05` step in `[0.05, 0.95]` strictly between the endpoint ratios that produces a valid split, with ties going to the higher ratio.

The preview highlights the aimed edge and its mirror edge where present. It marks the snapped split position and its twin, and draws a line from each split position to the opposite vertex of each face using that edge. The overlay appears only on the stage. While a split is refused, show the targeted edge in the error role instead of previewing a valid cut. The [Tool options](../tool-options/spec.md) pane is titled `Split Edge` and shows one line and no controls: `Click an edge to split it, or aim with the arrow keys and press Enter.` Replace that line while aim is refused with the reason, including when no on-step position fits between the endpoints.

### Apply the split

In one model edit, create the edge-locked node and its twin (one node for a centreline edge), and replace every face using the aimed edge or its distinct mirror edge with two triangular faces in outward `+z` winding. A shared centreline edge is split once with the same new node used on both sides. No existing node moves. Refuse the edit without changing the model if the resulting geometry, locks or panels would break [Model validity](../../model/spec.md#constraints).

[Panels](../body-shaping/panels/spec.md#constraints) owns panel membership for the replacement faces. New nodes and faces get fresh identities and append to the end of their owning mesh's runs. Surviving faces, nodes and panels keep their relative order; surviving faces and nodes keep their identities. Change no remembered selection except through [Selection's Validity rule](../../selection/spec.md#constraints), which prunes references to replaced faces without selecting the replacements.

## Scenarios

```gherkin
Feature: Split Edge

  Scenario: Skip Split Edge when only an inactive mesh has faces
    Given the active mesh has no faces and another mesh has faces
    When I press E
    Then Split Edge stays unavailable and the active tool is unchanged

  Scenario: Split a sloped plate and build off its side
    Given a mirrored pair of unlinked faces has an outside edge on each side
    When I aim on the port edge at 48 percent of the distance from its start to its end
    Then the preview marks the split at 50 percent on each side and joins each mark to its face's opposite vertex
    When I click the edge
    Then the new nodes lie halfway along the 3D edges and both halves of each old face form a panel
    And the stage, Previews and exported artwork show each original surface without the cut line
    When I use Add Face to build out from one sub-edge and change the new outer node's height
    Then the added face angles away from the panel without bending it

  Scenario: Split the centreline edge of two twin faces
    Given two unlinked mirror-twin faces share an edge on the centreline
    And Split Edge has stage focus with no aim, with that edge first in traversal order
    When I press ArrowRight and then Enter
    Then the shared edge gains one centreline node with two centreline anchors and no twin
    And the two new halves on each side make one panel per side, each the other's twin

  Scenario: Replace faces within a panel without selecting their halves
    Given a panel has two selected faces remembered in Select Surface and their shared edge can be split
    And an unrelated panel is also selected
    When I split the shared edge
    Then the four new halves replace both old faces in their panel and the twin panel follows suit
    And the unrelated panel and all surviving faces keep their places relative to one another
    And only the unrelated panel's faces remain selected when I return to Select Surface

  Scenario: Split a sub-edge without chaining locks
    Given a target edge joins anchor A to a node locked to A and B at `t = 0.30`
    When I aim at the sub-edge's midpoint and split it
    Then the new node is locked directly to A and B at `t = 0.15`

  Scenario: Refuse a sub-edge with no interior step
    Given a target edge joins two nodes on the same anchor segment at `t = 0.40` and `t = 0.45`
    When I aim and try to split it
    Then Tool options says no on-step position fits and the model is unchanged
    When I press Escape and then Enter with the stage focused
    Then there is no aim and no split occurs
```
