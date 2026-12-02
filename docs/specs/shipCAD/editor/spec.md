---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T04:48:22Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:18:08Z"
---

# Editor

## Context

Ship designers shape and inspect a model on the [ShipCAD](../spec.md) stage while judging the result in the [Previews](../previews/spec.md). Meshes can overlap in plan, so the designer edits one layer's geometry at a time without hiding the rest of the ship.

## Blueprint

Draw the model on an edge-to-edge bow-up stage over a one-CAD-unit grid aligned to the CAD origin, with 10-unit major lines and a distinct `x = 0` centreline. [View](view/spec.md) owns the stage's magnification and position, and the levels at which the one-unit lines show. [Backdrop](backdrop/spec.md) decides whether the grid shows and what else shows behind the model. The canvas has no surrounding prose captions.

| Space | Convention |
| --- | --- |
| CAD | `x` crosses the ship with negative port, positive starboard and `x = 0` at the centreline. Negative `y` is forward (bow, up on screen) and positive `y` is aft. `z` is height out of the screen, with `z = 0` as the baseline. |
| Game ship-local | `gameX = -y` (forward), `gameY = x` (right). One CAD unit equals one game ship unit. |

The editor binds its surfaces to the shared [Selection](../selection/spec.md). [Selection tools](../selection/tools/spec.md) own mode activation, shortcuts and focus handoff on mode changes. [Node selection](node-selection/spec.md), [Surface selection](surface-selection/spec.md) and [Mesh selection](mesh-selection/spec.md) own what each mode picks and its mode-specific interactions. [Body shaping](body-shaping/spec.md) owns the seeded mesh and its geometry rules. [Add Face](add-face/spec.md) owns adding nodes and faces to a mesh; [Remove Face](remove-face/spec.md) owns deleting faces; [Split Edge](split-edge/spec.md) owns splitting face edges and adding locked nodes. [View](view/spec.md) owns zoom, pan and fit for the stage, and its on-stage controls. [Tool options](tool-options/spec.md) owns the right-docked pane of options for the active tool. [Backdrop](backdrop/spec.md) owns the last section of that pane's sheet and the stage layers behind the model: the grid, the reference image and the Practice sky.

### Active editing layer

The active editing layer is one mesh or placed cockpit, identified by its stable [part ID](../model/spec.md#constraints), or none if the model has no parts. On open or reload, activate the first mesh in model order (`Hull` in the seed), even if it is empty; if there is no mesh, activate the first cockpit. The active layer is workspace state, not part of the autosaved model or either export.

The workspace shows the active layer's name, or that there is no active layer, both visibly and to assistive technology. An explicit `Edit layer` action works by pointer or keyboard from every tool, even with Tool options collapsed. It can activate any part, including a covered or empty mesh, without relying on a stage hit. Its choices remain distinguishable when names repeat. Choosing the already active layer does not reset editing state. A newly added mesh becomes active. Renaming, reordering, changing tools and selecting or deselecting whole parts do not change the active layer.

Only the active mesh supplies geometry editing marks, pointer hits and hover targets, keyboard stops, accessible geometry options and mutation targets. This includes the shoulder handle and markers, node and lock edits, panels, and Add Face, Remove Face and Split Edge. If a cockpit is active or there is no active part, there are no mesh geometry targets and no Build tool is available. `Edit layer` does not add cockpit editing controls.

Changing to a different layer clears both remembered geometry selections (nodes and faces), hover, geometry keyboard positions, unfinished geometry gestures, tool-local aim and pending confirmations. Completed edits stay; switching back does not restore the old geometry selection or tool-local state. The whole-part selection and its keyboard position are unaffected by a layer change itself.

Keep the current tool when it remains available on the new layer. If a Build tool becomes unavailable, activate its backing selection tool as defined by [Selection tools](../selection/tools/spec.md). Keep focus on the initiating control if it remains focusable, or return focus to `Edit layer` if the action's chooser closes. If the change instead removes a focused geometry control, move focus to the current tool's stage control, or to `Edit layer` if no stage control is focusable.

The active layer does not filter the stage's model artwork, the [Previews](../previews/spec.md), either export, or [Fit to model](view/spec.md#fit-to-model). [Mesh selection](mesh-selection/spec.md) still targets whole parts across the model, including multiselect and [Raise and Lower](mesh-selection/tool-options/spec.md).

### Stage selection input

These stage input rules apply only while a selection tool is active. Each Build tool owns stage input while active. Under every tool, [View](view/spec.md) owns wheel and pinch input on the stage and left-drags made with Space held; those are not clicks or pointer moves under the rules below.

| Stage input | Effect |
| --- | --- |
| Click a selectable element without Shift | Replace the active kind's selection with that element. |
| Shift-click a selectable element | Toggle that element in the active kind's selection. |
| Click without Shift where there is no hit for the active kind | Clear the current selection. |
| Shift-click where there is no hit for the active kind | Keep the current selection. |
| Unmodified `ArrowRight` or `ArrowLeft` with the active stage selector focused | Move to the next or previous selectable element, respectively, in the source model's element order for the active kind. Focus stays on the selector. |
| Escape with the active stage selector focused | Clear the current selection and retain focus on the selector. |
| Pointer moves or leaves | Set the hover candidate to the element under the pointer, or clear it over empty space or when the pointer leaves. |

Stage selection clicks give focus to the stage selector. In Select Surface these inputs treat the faces of a panel as one element, as [Surface selection](surface-selection/spec.md) defines. Selection gestures leave the mode and the remembered selections for the other kinds unchanged. The stage marks each selected element and distinguishes the hover candidate.

## Scenarios

```gherkin
Feature: Editor

  Scenario: Add and remove a face from the selection with Shift-click
    Given Select Surface is active and one face is selected
    When I Shift-click a different face on the stage
    Then both faces are marked selected
    When I Shift-click the first face
    Then only the second face is selected

  Scenario Outline: Open with an active layer independent of selection
    Given <opening model>
    When I open ShipCAD
    Then the layer indicator shows <active layer>
    And Select Node is active and nothing is selected

    Examples:
      | opening model                                  | active layer      |
      | no saved draft                                 | Hull              |
      | a saved draft ordered cockpit, empty mesh, fin | the empty mesh    |
      | a saved draft with two cockpits and no meshes   | the first cockpit |
      | a saved draft with no parts                    | no active layer   |

  Scenario: Edit a covered mesh without leaving Select Surface
    Given Hull is active and draws over a fin
    And both the node and face selections contain Hull geometry
    When I use Edit layer from the keyboard to activate the fin
    Then the indicator identifies the fin and Select Surface stays active
    And Hull still draws over the fin but its faces are not marked, hovered, hit, traversed or offered as accessible options
    And a click over a covered face of the fin targets that face
    When I use Edit layer to return to Hull and then switch to Select Node
    Then no Hull node or face selection returns

  Scenario: Fit and hand off the whole ship while editing one layer
    Given an empty fin mesh is active and the model also contains Hull and a placed cockpit
    When I choose Fit to model and export the SVG master and Markdown integration brief
    Then the fit includes Hull and the cockpit
    And the stage artwork and previews still show Hull and the cockpit
    And both exports describe the full model without recording the active layer

  Scenario: Leave an unfinished cut when activating a cockpit
    Given Remove Face has marked a cut on Hull and a cockpit is placed above it
    When I activate the cockpit using Edit layer
    Then the cut mark and aim disappear without cutting Hull
    And Select Surface becomes active, with no mesh geometry target and no Build tool available
    And focus stays on Edit layer or returns to it from the chooser
    When I activate Hull and use Remove Face to click the same face once
    Then the face is marked for removal but is not deleted

  Scenario: Navigate the current selection with the keyboard
    Given the stage selector has focus in Select Node, Select Surface or Select Mesh
    And one element is selected with a successor in the source model's order for that kind
    When I press ArrowRight without modifiers
    Then the selection moves to that successor even if it is to the left on the stage
    When I press ArrowLeft without modifiers
    Then the selection returns to the original element and stage focus is retained
    And the model geometry is unchanged
```
