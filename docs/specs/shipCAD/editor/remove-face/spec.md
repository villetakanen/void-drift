---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-20T09:14:19Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T14:11:38Z"
---

# Remove Face

## Context

A ShipCAD designer uses Remove Face to cut an unlinked face or a whole panel, with its mirror where present, and clean up nodes the cut leaves unused.

## Blueprint

Remove Face sits with [Add Face](../add-face/spec.md) on the Build rail, not on the Selection mode rail. [Selection tools](../../selection/tools/spec.md) owns its `R` shortcut, checked state and focus handoff. Remove Face owns [Editor](../spec.md) stage input while active and uses surface selection mode without activating Select Surface. Its [Tool options](../tool-options/spec.md) pane shows one line and no controls: `Click a face or panel to mark the cut, then click the same face or panel to remove it. Or aim with the arrow keys and press Enter twice.`

Remove Face extends Surface selection's [stage face targeting and grouping](../surface-selection/spec.md#stage-face-targeting), not its selection gestures. To cut a single face from a panel, first use [Unlink](../surface-selection/tool-options/spec.md) in Select Surface.

Remove Face starts with no local selection, even if Select Surface remembers one. Its tool-local selection holds at most one unit, separate from aim and shared [Selection](../../selection/spec.md). The first activation selects the targeted unit. Activating the same unit again, by clicking any of its faces or using its keyboard stop, deletes the marked footprint and clears the local selection. Activating a different unit, including the selected unit's distinct mirror, instead selects that unit without deleting anything.

The stage marks exactly the faces in the selected unit and in its distinct mirror unit, if one exists, using [Model](../../model/spec.md#blueprint)'s twin rules. This deletion footprint stays visible over occluding artwork and without aim. Distinguish the aimed unit from the footprint without obscuring it.

| Stage input | Remove Face behaviour |
| --- | --- |
| Pointer movement or exit | Pointer aim follows the shared hover candidate's unit. Movement replaces keyboard aim even on a miss; leaving the stage drops pointer aim but keeps keyboard aim while the stage control has focus. |
| Click | Activate the hit face's unit regardless of Shift, or clear the local selection on a miss. Clear aim and hover. |
| Keyboard traversal | Set keyboard aim without selecting and clear pointer hover. Arrow keys step from the current aim, including pointer aim. With no aim, a forward step starts at the first stop and a backward step at the last. Stop at the ends. |
| Keyboard activation (`Enter`) | Activate only a keyboard-aimed unit; ignore repeat key events. Space activates nothing: it belongs to [View](../view/spec.md). After deletion, aim at the first surviving stop after the target's stop in the pre-edit order, or the nearest surviving predecessor if there is no successor. Leave it unselected. |
| Stage `Escape` | Clear the local selection, aim and hover without changing the model or remembered selections. Remove Face stays active and keeps stage focus. |

Pointer movement and focus changes alone neither select nor delete. Losing stage focus clears keyboard aim; leaving the tool clears its local selection, aim and hover. The local selection and aim are stage state and are not saved.

### Constraints

- On confirmation, delete the entire marked footprint and its qualifying nodes in one model edit. [Panels](../body-shaping/panels/spec.md#constraints) owns panel cleanup in that same edit. Deletion needs no further confirmation. [Undo](../edit-history/spec.md) restores the whole cut in one step.
- A node qualifies if at least one deleted face uses it and no surviving face uses it. Keep nodes that were already loose and nodes that surviving faces use. To preserve [Model](../../model/spec.md#constraints)'s reciprocal mirror links, remove an off-centre twin pair only if both nodes independently qualify; otherwise keep both. This also applies when cutting a face with no twin.
- If a qualifying node is an anchor of a surviving edge-locked node, [unlock](../body-shaping/spec.md#edge-locked-nodes) the survivor and its mirror twin without moving either, in the same edit as the deletion.
- Keep every layer. Preserve surviving identities, relative order, coordinates and mirror links. Change no remembered selection except through Selection's [Validity rule](../../selection/spec.md#constraints), which prunes references to deleted faces and nodes.
- Allow deletion through the last face of the active mesh. The stage, [Previews](../../previews/spec.md), workspace autosave and the [SVG master](../../export/spec.md) follow the resulting model. Removed triangles leave no fill; any lower artwork shows through. An empty mesh contributes no artwork. Neither the previews nor the SVG master shows the deletion footprint.
- Remove Face is available only when the [active editing mesh](../spec.md#active-editing-layer) has faces. When deletion leaves no faces in that mesh, activate Select Surface with the standard focus handoff, including to its stage control when deleting from the stage. Remove Face becomes unchecked and unavailable, and `R` does nothing until there is a face again.

## Scenarios

```gherkin
Feature: Remove Face

  Scenario: Select and cut through the top mesh
    Given an unlinked face with a distinct twin shares an edge with another face of its upper mesh and covers a face of a lower mesh
    And the upper mesh is active and an unrelated face of that mesh is selected in Select Surface
    When I activate Remove Face and click the shared edge over the lower face
    Then the topmost hit triangle is selected only in Remove Face, the footprint marks it and its twin, and no face is deleted
    When I move the pointer off the stage
    Then the footprint stays visible without hover
    When I click the same edge again
    Then the hit triangle and its twin are the only faces removed, and the lower artwork shows through where they were the only cover
    And the unrelated face stays selected when I return to Select Surface

  Scenario: Confirm a panel cut from another face of the same panel
    Given two port faces form a panel and their starboard twins form its twin panel
    And the four faces use a node pair exclusive to the cut and another shared with an unrelated panel and its twin
    And a centreline node is already loose
    And Select Surface remembers both port faces and the unrelated panel, and Select Node remembers both node pairs
    When I activate Remove Face and click one port face
    Then the footprint marks all four faces and no others, and the model is unchanged
    When I click the other port face
    Then both panels, all four faces and the exclusive node pair leave the model in one edit
    And the shared node pair, the loose node and the unrelated panels remain unchanged
    And only the unrelated panel remains selected when I return to Select Surface
    And only the shared node pair remains selected when I switch to Select Node

  Scenario: Keep both nodes when only one twin qualifies
    Given an unlinked face with no face twin uses one centreline node and two port nodes, none shared with another face
    And one starboard twin is already loose and the other belongs to a surviving face
    When I click the unlinked face twice in Remove Face
    Then the face and its centreline node leave the model
    And both node pairs stay unchanged, with reciprocal mirror links

  Scenario: Release locks when an anchor is cut away
    Given a split panel has a boundary node locked to A and B and another face uses the locked node but not A
    And A and its twin are used only by the split panel and its twin panel
    When I confirm the cut on the split panel
    Then A and its twin are removed
    And the surviving locked node and its twin become free at their unchanged coordinates

  Scenario: Confirm a self-twin panel cut from the other side
    Given a self-twin panel holds faces on both sides of the centreline
    When I click a port face of the panel in Remove Face
    Then the footprint marks the whole panel and no face is deleted
    When I click a starboard face of the same panel
    Then the one panel and all its faces leave the model in one edit

  Scenario: Unlink before cutting a single face
    Given two faces form a panel with a distinct twin panel
    When I select the panel and choose Unlink in Select Surface
    And I activate Remove Face and click one of the formerly linked faces twice
    Then that face and its twin are the only faces removed

  Scenario: Aim by keyboard and skip stops removed by the cut
    Given model face order starts with a port face, its twin, a second port face, an unlinked face, and the second port face's twin
    And the two port faces form a panel and their twins form its twin panel
    And another mesh covers the port panel and Remove Face has stage focus
    When I press Home and then ArrowRight twice
    Then aim moves from the occluded port panel to its twin panel and then to the unlinked face without selecting or deleting anything
    When I press Home and hold Enter until it repeats
    Then the footprint marks both panels but neither is deleted
    When I release Enter and press it again
    Then both panels and their faces leave the model, and the unlinked face is aimed at but unselected
    When I press Enter again
    Then the unlinked face is selected but not deleted
    When I press Escape and then Enter
    Then the footprint and aim clear, no further face is deleted and Remove Face still has stage focus

  Scenario: Retarget to a distinct mirror unit
    Given Remove Face is active with a port panel selected
    When I point at its twin panel and press Enter without a keyboard aim
    Then the port panel remains selected and nothing is deleted
    When I click a face of the twin panel
    Then the twin panel becomes the target, the footprint stays the same and nothing is deleted
    When I click the same face again
    Then both panels and their faces are deleted
    And the model discards their shade adjustments and retains the adjustments on surviving surfaces

  Scenario: Deselect without editing the model
    Given Remove Face is active with a face selected
    When I click empty stage
    Then the footprint clears, Remove Face has stage focus and the model and remembered selections are unchanged
    When I click the face, switch to Select Surface and return to Remove Face
    Then no face is selected in Remove Face and no face is deleted

  Scenario: Remove the last face and build again
    Given the active mesh has one self-twin face and no loose nodes, and the model has faces on another mesh and a placed cockpit
    When I select that face in Remove Face and click it again
    Then the face and all three of its nodes leave the model, but the empty mesh remains active
    And the mesh contributes no artwork and the other mesh and cockpit remain visible on the stage
    And Select Surface is checked with stage focus and Remove Face is unavailable
    When I press R
    Then Select Surface stays active
    When the workspace autosaves and I reload it
    Then the same mesh still has no nodes or faces
    When I make that empty mesh active
    And I make a face in that mesh with Add Face from three new positions
    Then Remove Face is available again
```
