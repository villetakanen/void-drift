---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-01T17:12:03Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-30T11:18:08Z"
---

# Editor

## Context

Ship designers shape and inspect a model on the [ShipCAD](../spec.md) stage while judging the result in the [Previews](../previews/spec.md).

## Blueprint

Draw the model on an edge-to-edge bow-up stage over a one-CAD-unit grid aligned to the CAD origin, with 10-unit major lines and a distinct `x = 0` centreline. [View](view/spec.md) owns the stage's magnification and position, and the levels at which the one-unit lines show. [Backdrop](backdrop/spec.md) decides whether the grid shows and what else shows behind the model. The canvas has no surrounding prose captions.

| Space | Convention |
| --- | --- |
| CAD | `x` crosses the ship with negative port, positive starboard and `x = 0` at the centreline. Negative `y` is forward (bow, up on screen) and positive `y` is aft. `z` is height out of the screen, with `z = 0` as the baseline. |
| Game ship-local | `gameX = -y` (forward), `gameY = x` (right). One CAD unit equals one game ship unit. |

The editor binds its surfaces to the shared [Selection](../selection/spec.md). [Selection tools](../selection/tools/spec.md) own mode activation, shortcuts and focus handoff on mode changes. [Node selection](node-selection/spec.md), [Surface selection](surface-selection/spec.md) and [Mesh selection](mesh-selection/spec.md) own what each mode picks and its mode-specific interactions. [Body shaping](body-shaping/spec.md) owns the seeded mesh and its geometry rules. [Add Face](add-face/spec.md) owns adding nodes and faces to a mesh; [Remove Face](remove-face/spec.md) owns deleting faces; [Split Edge](split-edge/spec.md) owns splitting face edges and adding locked nodes. [View](view/spec.md) owns zoom, pan and fit for the stage, and its on-stage controls. [Tool options](tool-options/spec.md) owns the right-docked pane of options for the active tool. [Backdrop](backdrop/spec.md) owns the last section of that pane's sheet and the stage layers behind the model: the grid, the reference image and the Practice sky.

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

  Scenario: Navigate the current selection with the keyboard
    Given the stage selector has focus in Select Node, Select Surface or Select Mesh
    And one element is selected with a successor in the source model's order for that kind
    When I press ArrowRight without modifiers
    Then the selection moves to that successor even if it is to the left on the stage
    When I press ArrowLeft without modifiers
    Then the selection returns to the original element and stage focus is retained
    And the model geometry is unchanged
```
