---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-20T14:41:12Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T15:10:22Z"
---

# Editor

## Context

Ship designers shape and inspect a model on the [ShipCAD](../spec.md) stage while judging the result in the [Previews](../previews/spec.md). Meshes can overlap in plan, so the designer edits one layer's geometry at a time without hiding the rest of the ship.

## Blueprint

Draw the model on an edge-to-edge bow-up stage over a one-CAD-unit grid aligned to the CAD origin, with 10-unit major lines and a distinct `x = 0` centreline. [View](view/spec.md) owns the stage's magnification and position, and the levels at which the one-unit lines show. [Stage](backdrop/spec.md) controls the placement and visibility of the grid and guides. The canvas has no surrounding prose captions.

| Space | Convention |
| --- | --- |
| CAD | `x` crosses the ship with negative port, positive starboard and `x = 0` at the centreline. Negative `y` is forward (bow, up on screen) and positive `y` is aft. `z` is height out of the screen, with `z = 0` as the baseline. |
| Game ship-local | `gameX = -y` (forward), `gameY = x` (right). One CAD unit is one flight world unit (WU) on every axis. The grid, pointer and keyboard input, snapping, transforms, bounds and reference artwork use that same unit. |

The editor binds its surfaces to the shared [Selection](../selection/spec.md). [Selection tools](../selection/tools/spec.md) own mode activation, shortcuts and focus handoff on mode changes. [Node selection](node-selection/spec.md), [Surface selection](surface-selection/spec.md) and [Layer selection](mesh-selection/spec.md) own what each mode picks and its mode-specific interactions. [Color](color/spec.md) selects meshes and circles and sets their colormaps. [Light](light/spec.md) sets the model’s directional light. [Body shaping](body-shaping/spec.md) owns the seeded mesh and its geometry rules. [Add Face](add-face/spec.md) owns adding nodes and faces to a mesh; [Remove Face](remove-face/spec.md) owns deleting faces; [Split Edge](split-edge/spec.md) owns splitting face edges and adding locked nodes. [Curve Edge](curve-edge/spec.md) shapes exposed mesh boundaries. [View](view/spec.md) owns zoom, pan and fit for the stage, and its on-stage controls. [Tool options](tool-options/spec.md) owns the pane of options for the active tool. [Stage](backdrop/spec.md) owns the separate sheet for guides, grid, reference and Practice sky.

[Stabilizers](stabilizers/spec.md) owns stage input for placing and aiming mirrored outlet pairs and inspecting their combined effect.

[Edit history](edit-history/spec.md) owns Undo and Redo for model edits.

### Changing designs

When [Designs](../designs/spec.md) activates a new or existing design, the editor applies [Fit to model](view/spec.md#fit-to-model) and the [opening active-layer rule](#active-editing-layer). It activates Select Node with nothing selected. Changing designs clears unfinished gestures, aim and pending confirmations, including when returning to a design.

### Active editing layer

The active editing layer is one mesh, placed cockpit or circle, identified by its stable [part ID](../model/spec.md#constraints), or none if the model has no parts. On open, reload or deletion of the active layer, activate the first mesh in model order (`Hull` in the seed), even if it is empty; if there is no mesh, activate the first remaining layer in model order. The active layer is workspace state, not part of the autosaved model or the [SVG master](../export/spec.md).

[Layer selection](mesh-selection/spec.md#blueprint) sets the editing target in Select Layer and [Color](color/spec.md#select-colorable-layers). Renaming, reordering and switching or reactivating tools do not change the active layer.

The editor shows the active layer's editable name as a visible, noninteractive status on the stage, accessible to assistive technology. For duplicate names, use the same distinguishing label as the [layer options](mesh-selection/tool-options/spec.md#layer-list). With no active layer, show `No active layer`. The status stays visible across tools, including when Options is collapsed. There is no separate editing-target picker or dropdown.

For Select Node, Select Surface and the Build tools, only the active mesh supplies geometry editing marks, pointer hits and hover targets, keyboard stops, accessible geometry options and mutation targets. This includes the shoulder handle and markers, node and lock edits, panels, and Add Face, Remove Face and Split Edge. If a cockpit or circle is active or there is no active part, there are no mesh geometry targets and no Build tool is available. The Layers pane's [cockpit options](mesh-selection/tool-options/spec.md#cockpit-options), [circle options](mesh-selection/tool-options/spec.md#circle-options) and [mesh transforms](mesh-selection/tool-options/spec.md#mesh-transform) follow the current layer selection, not the active editing layer.

Changing to a different layer clears both remembered geometry selections (nodes and faces), geometry hover, geometry keyboard positions, unfinished geometry gestures, tool-local aim and pending confirmations. Completed edits stay; switching back does not restore the old geometry selection or tool-local state. The change itself leaves whole-layer selection, hover and keyboard position to their normal rules.

Keep the current tool when it remains available on the new layer. If a Build tool becomes unavailable, activate its backing selection tool as defined by [Selection tools](../selection/tools/spec.md). A layer selection follows its normal stage or list focus rules; activation causes no additional focus handoff. Otherwise, keep focus on the initiating control if it remains focusable. If the change removes a focused geometry control, move focus to the current tool's stage control.

The active layer does not filter the stage's model artwork, the [Previews](../previews/spec.md), the SVG master or [Fit to model](view/spec.md#fit-to-model). [Layer selection](mesh-selection/spec.md) still targets whole layers across the model, including multiselect and [Raise and Lower](mesh-selection/tool-options/spec.md).

### Stage selection input

These stage input rules apply while Select Node, Select Surface, Select Layer or Color is active. Light and each Build tool own stage input while active. Under every tool, [View](view/spec.md) owns wheel and pinch input on the stage and left-drags made with Space held; those are not clicks or pointer moves under the rules below.

| Stage input | Effect |
| --- | --- |
| Click a selectable element without Shift | Replace the active kind's selection with that element. |
| Shift-click a selectable element | Toggle that element in the active kind's selection. |
| Click without Shift where there is no hit for the active kind | Clear the current selection. |
| Shift-click where there is no hit for the active kind | Keep the current selection. |
| Unmodified `ArrowRight` or `ArrowLeft` with the active stage selector focused | Move to the next or previous selectable element, respectively, in the source model's element order for the active kind. Focus stays on the selector. |
| Escape with the active stage selector focused | Clear the current selection and retain focus on the selector. |
| Pointer moves or leaves | Set the hover candidate to the element under the pointer, or clear it over empty space or when the pointer leaves. |

Stage selection clicks give focus to the stage selector. In Select Surface these inputs treat the faces of a panel as one element, as [Surface selection](surface-selection/spec.md) defines. Selection gestures leave the mode unchanged. They leave the remembered selections for the other kinds unchanged unless the editing target changes and resets geometry selection. The stage marks each selected element and distinguishes the hover candidate.

## Scenarios

```gherkin
Feature: Editor

  Scenario: Leave an unfinished face behind when switching designs
    Given I have zoomed in on Design 1 and placed a pending point in Add Face
    When I switch to Design 2
    Then the stage fits Design 2 with Select Node active and nothing selected
    When I switch back to Design 1 and activate Add Face
    Then the pending point does not return

  Scenario: Add and remove a face from the selection with Shift-click
    Given Select Surface is active and one face is selected
    When I Shift-click a different face on the stage
    Then both faces are marked selected
    When I Shift-click the first face
    Then only the second face is selected

  Scenario Outline: Open with an active layer independent of selection
    Given <opening model>
    When I open ShipCAD
    Then Select Node is active and nothing is selected
    And the stage status names <editing row>
    When I activate Select Layer
    Then the Layers list marks <editing row> as Editing
    And nothing is selected

    Examples:
      | opening model                                  | editing row       |
      | no saved draft                                 | Hull              |
      | a saved draft ordered cockpit, empty mesh, fin | the empty mesh    |
      | a saved draft with two cockpits and no meshes   | the first cockpit |

  Scenario: Open with no layers
    Given a saved draft with no parts
    When I open ShipCAD
    Then Select Node is active with no geometry targets and no Build tool available
    And the stage status shows `No active layer`
    When I activate Select Layer
    Then the Layers list is empty with no Editing row

  Scenario: Edit a covered mesh
    Given Hull is active and draws over a fin
    And both the node and face selections contain Hull geometry
    When I activate Select Layer and select the fin in the Layers list by keyboard
    And I return to Select Surface
    Then no face is selected
    And Hull still draws over the fin but its faces are not marked, hovered, hit, traversed or offered as accessible options
    And a click over a covered face of the fin targets that face
    When I return to Select Layer and select Hull in the Layers list
    And I return to Select Surface and then Select Node
    Then no Hull node or face selection returns

  Scenario: Fit and hand off the whole ship while editing one layer
    Given an empty fin mesh is active and the model also contains Hull and a placed cockpit
    When I choose Fit to model and then activate Download SVG
    Then the fit includes Hull and the cockpit
    And the stage artwork and previews still show Hull and the cockpit
    And the SVG describes the full model without recording the active layer or stage view

  Scenario: Leave an unfinished cut when activating a cockpit
    Given Remove Face has marked a cut on Hull and a cockpit is placed above it
    When I activate Select Layer and select the cockpit in the Layers list
    Then the cut mark and aim disappear without cutting Hull
    And Select Layer remains active, with no Build tool available
    When I activate Select Surface
    Then there are no mesh geometry targets
    When I return to Select Layer and select Hull
    And I use Remove Face to click the same face once
    Then the face is marked for removal but is not deleted

  Scenario: Navigate the current selection with the keyboard
    Given the stage selector has focus in Select Node, Select Surface or Select Layer
    And one element is selected with a successor in the source model's order for that kind
    When I press ArrowRight without modifiers
    Then the selection moves to that successor even if it is to the left on the stage
    When I press ArrowLeft without modifiers
    Then the selection returns to the original element and stage focus is retained
    And the model geometry is unchanged
```
