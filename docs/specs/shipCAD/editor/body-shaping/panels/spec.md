---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T09:14:19Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T14:11:38Z"
---

# Panels

## Context

A ShipCAD model draws a low-poly ship body from flat-shaded triangles. Raising or lowering one node bends the triangles around it into folds, each with its own shade. A panel links faces so they stay in one plane with one shade. A larger flat surface, such as a plate, a chamfer or a wedge, then reads as one surface, and complex forms can be shaped by moving a few nodes.

A panel is a constraint on triangles, not a merged polygon. The faces keep their identities, and faces that do not touch can share a plane. [Body shaping](../spec.md) owns the geometry rules that panels extend.

## Blueprint

A panel is a constraint stored in the model, not a polygon. Its faces stay triangles with their own identities, so [Selection](../../../selection/spec.md)'s elements, hit-testing and the faces' order are the same with and without panels. [Surface selection](../../surface-selection/spec.md) selects a panel's faces together, as one unit.

| Term | Rule |
| --- | --- |
| Panel | Two or more faces of the model held in one plane `z = ax + by + c`. A panel's faces all belong to one mesh. The faces need not share an edge or a node. A face belongs to at most one panel. A node belongs to the panel of every face it is a vertex of, so it may belong to several. |
| Twin panel | The panel made of a panel's mirror-twin faces. Every panel has one; the two are made and removed together. A panel that holds a face and that face's twin is its own twin: it holds the twin of each of its faces and its plane is level across the ship (`a = 0`), so it tilts only fore and aft. |
| Inner edge | An edge shared by two faces of one panel. |

| Command | Effect |
| --- | --- |
| Link | Makes one panel of the selected faces and makes its twin panel. Selected panels merge into it. The first-selected face or panel keeps its plane; every other node of the new panel moves in `z` onto that plane. |
| Unlink | Removes every panel that holds a selected face, with its twin panel. No node moves. |

Both commands leave the mode as it was and deselect no face. After Link the selection holds every face of the new panel, which adds twin faces only when the panel is its own twin. [Surface options](../../surface-selection/tool-options/spec.md) owns where the commands appear, when they are available and how a refused link is reported.

### Constraints

| Rule | Behaviour |
| --- | --- |
| Edge split | [Split Edge](../../split-edge/spec.md) replaces each split face in its panel with its two halves. For each unlinked face it splits, the two halves form a new panel in the original face's plane. When the original face has a distinct twin, that twin's halves form the twin panel. An automatic panel does not run Link or move nodes. |
| Face deletion | When [Remove Face](../../remove-face/spec.md) deletes a panel's faces, the same edit removes that panel and its twin. All other panels retain their membership and order. |
| Flatness | Every link and every edit leaves each panel's nodes in its plane. [Panel flatness](flatness/spec.md) owns which heights move to keep it so, the levelled link that is the exception to the first-selected plane, and when a link is refused. |
| Look | A panel's faces share one normal, so [Light](../../light/spec.md#facet-shading) assigns them one shade step. Outside Select Surface, the stage, the [Previews](../../../previews/spec.md) and the exported SVG artwork draw no inner edge, so the panel reads as one surface. [Surface selection](../../surface-selection/spec.md) draws inner edges dashed. The Remove Face footprint and Split Edge preview are stage overlays, not changes to panel artwork. |
| Persistence | Panels are part of the [model](../../../model/spec.md). Workspace autosave restores them. |

## Scenarios

```gherkin
Feature: Panels

  Scenario: Link two faces that already share a plane
    Given the seeded model with every node at `z = 0`
    And Select Surface is active with the face spanning the nose and the port shoulder selected first and the face spanning the port shoulder and the port wing tip second
    When I choose Link
    Then those two faces are a panel and their starboard twins are its twin panel
    And no node moves and the same two faces are selected
    And each panel's faces show one shade step
    And Select Node, Select Layer, the previews and the exported SVG artwork show no edge between the faces of a panel

  Scenario: Move the other faces onto the first-selected face's plane
    Given the seeded model with the nose at `z = 6` and every other node at `z = 0`
    And the face spanning the nose and the port shoulder is selected first and the face spanning the port shoulder and the port wing tip second
    When I choose Link
    Then both wing tips are at `z = -3.25` and keep their `x` and `y`
    And the nose stays at `z = 6` and the spine and both shoulders at `z = 0`
    When I choose Unlink, set the wing tips back to `z = 0`, select the same faces in the opposite order and choose Link
    Then the nose is at `z = 0` and no other node has moved

  Scenario: Merge panels by linking a face of one
    Given the nose-to-shoulder and shoulder-to-wing-tip faces are linked on each side in the plane `z = -0.25y`
    And the port panel is selected first and the port wing-tip-to-wing-root face second
    When I choose Link
    Then the three port faces are one panel and their starboard twins are its twin panel
    And both wing roots are at `z = -3.25`

  Scenario: Unlink a panel
    Given a port panel of two faces and its twin panel, with the port panel selected
    When I choose Unlink
    Then neither panel exists, no node has moved and the same two faces are selected
    When I change the height of a node of those faces
    Then no other node moves except its mirror twin

  Scenario: Link and unlink faces with different adjustments on each side
    Given the first selected port surface has adjustment −1 and its starboard twin has +2
    And the second selected port surface and its twin have zero adjustment
    When I choose Link
    Then every face in the port panel uses −1 and every face in the starboard panel uses +2
    When I choose Unlink
    Then each former port panel face keeps −1 and each former starboard panel face keeps +2

  Scenario: Link a surface and its twin into a single panel
    Given the first selected surface has adjustment −1 and its selected twin has +2
    When I choose Link
    Then every face of the self-twin panel uses −1 and shows the same shade

  Scenario: Restore panels
    Given a model with a panel and its twin panel has autosaved
    When I reload ShipCAD in the same browser
    Then both panels return with every node at its saved height
    And each panel's faces show one shade step
```
