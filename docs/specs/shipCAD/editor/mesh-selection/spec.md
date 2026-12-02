---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T09:30:43Z"
verified:
  - by: human:ville-takanen
    at: "2026-11-29T17:43:24Z"
---

# Layer selection

## Context

Ship designers select a whole layer on the stage or in the Layers stack to choose which layer they edit across tools.

## Blueprint

Select Layer picks whole layers: meshes and placed production cockpits. The [Editor stage input rules](../spec.md#stage-selection-input) apply to layer selection on the stage. Clicking and hovering target the topmost drawn selectable mesh or cockpit whose drawn shape contains the pointer. For a cockpit, test the [placed catalog footprint](../../model/spec.md#blueprint). Empty areas inside a bounding box count as a miss unless the drawn shape of another mesh or cockpit is hit. Keyboard traversal can reach meshes and cockpits covered by others.

On the stage or in the Layers stack, replacing the whole-layer selection with a layer or Shift-adding a layer makes it the [active editing layer](../spec.md#active-editing-layer). This includes pointer and keyboard selection wherever a layer is selectable, and the Layers pane's Add mesh and Add cockpit commands, which select the new layer. Shift-removing, clearing the selection with Escape or a miss, and hovering leave the active layer unchanged. It can remain active while unselected.

The editor writes the mesh or cockpit under the pointer as the shared [Selection](../../selection/spec.md) hover candidate. It clears on a miss, when the pointer leaves the stage selection area or when the mode changes. The [Layers pane](tool-options/spec.md) sets and clears the same candidate from its rows. The stage distinguishes unselected, selected, hovered, and selected-and-hovered meshes and cockpits while keeping their artwork visible. It draws a separate frame around the live CAD bounding box of each selected mesh or cockpit that has drawn geometry. A [mesh without faces](../../model/spec.md#constraints) stays in keyboard traversal but has no hit area or frame; while selected it shows the empty mesh marker.

| Empty mesh marker | Rule |
| --- | --- |
| Shown for | Each selected mesh that has no faces, whether or not it has nodes. |
| Shape | Two crossing straight lines forming an X: the diagonals of a square 8 CAD units wide and high centred on the CAD origin, `x = 0`, `y = 0`. One CAD unit is one line of the [Editor](../spec.md#blueprint)'s grid. Every empty mesh's marker is in that one place. |
| View | The marker is drawn in CAD space with the other selection marks, so it pans and zooms with the model under [View](../view/spec.md) and shows whether or not the grid does. |
| Styling | The selected styling of the selection frame, and the selected-and-hovered styling while the mesh is also the hover candidate. |
| Not geometry | The marker is not a hit area and not part of the model: clicks and hovers on the stage pass through it, and the mesh's bounds and Fit to model ignore it. |

Switching modes preserves the remembered layer selection. A stage selection click focuses the stage selector, named `Layers on stage` for assistive technology. Its options follow the [Layers pane's naming rule](tool-options/spec.md#layer-list). Escape there clears the selection and retains the mode and focus under the Editor rules. Escape in a focused text-entry control leaves the layer selection as it was. The Layers pane owns the [layer commands](tool-options/spec.md#blueprint) and [mesh transforms](tool-options/spec.md#mesh-transform) for the selection. With `Layers on stage` focused, `Delete` or `Backspace` runs `Remove cockpit` when available.

The stage keeps a keyboard position independently of the selected set. Replacing the selection by stage click or Shift-adding a layer moves the position to that layer. Clearing the selection, deselecting one layer or switching tools leaves the position in place. With the stage selector focused, the following keys replace the selection with one mesh or cockpit, move the position to it and retain focus.

| Key | Mesh or cockpit selected |
| --- | --- |
| Unmodified `ArrowRight` or `ArrowDown` | Next one from the keyboard position in source model order. |
| Unmodified `ArrowLeft` or `ArrowUp` | Previous one from the keyboard position in source model order. |
| `Home`, `End` | First or last one in that order, respectively. |
| `Enter` | The one at the keyboard position. Space selects nothing: it belongs to [View](../view/spec.md). |

### Cockpit drag

In Select Layer, left-drag a hit cockpit on the stage without Shift and with Space pan unarmed. The drag replaces the layer selection with that cockpit, activating it and moving the layer keyboard position to it as a click would. Move its centre live with the pointer's movement, snapping both axes to the `0.25` CAD unit step within the [cockpit editing ranges](tool-options/spec.md#cockpit-options). [View](../view/spec.md#space-pan) holds the view until release, as for a shoulder drag. A press and release without movement remains a normal selection click and does not change the cockpit's position.

## Scenarios

```gherkin
Feature: Layer selection

  Scenario: Pick the topmost cockpit and reach the covered mesh by keyboard
    Given Select Layer is active and a cockpit is drawn on top of a mesh
    And the mesh immediately precedes the cockpit in source model order
    When I move the pointer into their overlap
    Then only the cockpit is hovered
    When I click there without Shift
    Then only the cockpit is selected, it is the active editing layer and the stage selector has focus
    And the stage shows the cockpit as both selected and hovered with its artwork visible
    When I press ArrowUp
    Then only the mesh is selected, it is the active editing layer and stage focus is retained
    And the cockpit is still hovered

  Scenario: Drag a cockpit to the editing bounds without moving the view
    Given Select Layer is active and I have started dragging an Aegis cockpit from near the starboard and forward limits
    When I move the pointer far enough to take the centre past both limits
    Then the cockpit and its selection frame move live to a centre of `x = 64`, `y = -64`
    And only this cockpit is selected and active for editing
    When I press Space and roll the wheel before releasing the drag
    Then the view stays unchanged

  Scenario: Remove a cockpit using the stage selector
    Given Select Layer is active with only one cockpit in the model and I have selected it on the stage
    When I press Delete with Layers on stage focused
    Then no layer remains, the keyboard position is cleared and the stage shows `No active layer`

  Scenario: Keep separate frames for a selected mesh and cockpit
    Given Select Layer is active with a mesh selected
    When I Shift-click a placed cockpit
    Then both are selected and each has its own live CAD bounding-box frame
    And the cockpit is the active editing layer
    When I Shift-click the cockpit and then Shift-click the mesh
    Then neither has a selection frame and Select Layer remains active
    And the unselected cockpit is still the active editing layer
    When I press Enter
    Then only the cockpit is selected

  Scenario: Miss in an empty corner of the mesh's bounding box
    Given Select Layer is active with a mesh selected
    When I move the pointer into an empty corner of its bounding box clear of any other drawn mesh or cockpit
    Then nothing is hovered
    When I Shift-click there
    Then the mesh stays selected
    When I click the same place without Shift
    Then nothing is selected and the mesh is still the active editing layer

  Scenario: Reselect a cockpit after clearing the selection
    Given Select Layer is active and I have just selected a cockpit by clicking it
    When I press Escape
    Then nothing is selected and the stage selector keeps focus in Select Layer
    And the cockpit is still the active editing layer
    When I press Enter
    Then only that cockpit is selected and stage focus is retained

  Scenario: Mark a selected mesh that has no faces
    Given Select Layer is active and the model holds a hull and a mesh with no faces, with only the hull selected
    Then the stage shows the hull's frame and no marker
    When I select only the empty mesh from the Layers list
    Then an X spans from `x = -4`, `y = -4` to `x = 4`, `y = 4` and from `x = -4`, `y = 4` to `x = 4`, `y = -4` in the selected styling
    And no frame is shown
    When I move the pointer over the empty mesh's row
    Then the X shows the selected-and-hovered styling
    When I zoom in and pan the stage
    Then the X stays centred on the CAD origin and 8 CAD units wide and high
    When I move the pointer onto the X, clear of any drawn mesh or cockpit
    Then nothing is hovered
    When I click there without Shift
    Then nothing is selected and the X is gone
```
