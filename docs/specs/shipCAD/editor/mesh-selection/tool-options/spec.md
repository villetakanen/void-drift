---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-13T06:39:32Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-13T07:16:39Z"
---

# Layers pane

## Context

The Layers pane shows every layer in drawing order, including covered layers and empty meshes. Seeing the whole stack makes it possible to choose a layer by name, see what draws above it, and change its position relative to the others.

## Blueprint

Select Layer shows one [Command bar](../../../../design-system/toolbar/command-bar/spec.md) above the [Side sheet list](../../../../design-system/side-sheet/list/spec.md) in Options. Name the bar `Layer commands` and supply the following commands in display order. Each uses the current [layer selection](../spec.md), independently of row focus and the active editing layer.

| Command | Available when | Effect |
| --- | --- | --- |
| `Add mesh` | Always. | Adds a mesh with no nodes and no faces, a fresh identity under Model's [identity rules](../../../model/spec.md#constraints) and the default name Model's Name rule gives a new mesh. |
| `Add cockpit` | Always. | Adds an `aegis` cockpit with a fresh identity, the master's [default name](../../../model/spec.md#constraints) and centre `x = 0`, `y = 0`. |
| `Add circle` | Always. | Adds a [circle](../../../model/circles/spec.md) with a fresh identity, centred at the origin with radius 4 u, Weapon colormap and Raised shading. |
| `Raise` | At least one selected layer has an unselected one after it in the order. | Moves selected layers one step later in the order, so they draw over one more. |
| `Lower` | At least one selected layer has an unselected one before it in the order. | Moves selected layers one step earlier in the order, so they draw under one more. |
| `Delete layer` | Exactly one layer is selected. | Removes the selected layer, even the last one. Deleting a mesh removes its nodes, faces, panels, locks and stamps. All other layers retain their data and relative order. |

### Layer list

The section heading `Layers` names the list. Supply one row per layer, including empty meshes, keyed by stable part ID in reverse model order (topmost first). Supply the active layer's row with visible and accessible trailing text `Editing`, even when it is unselected or another row has focus. With no active layer, omit the marker.

Assign display labels in model order. Collapse each run of whitespace in a stored name to one space and reserve all resulting names. The first occurrence uses that name. For each duplicate, append a space and a number in parentheses, starting at `(2)` and skipping labels already reserved or assigned. Use the same label as the visible row text, accessible row name and stage option name. Generating labels preserves stored names.

Supply the shared selected IDs, including every layer in a stage multi-selection. Activating a row by clicking its label or body, or by pressing Enter while browsing, reports its ID. ShipCAD replaces the selection with that layer, makes it active for editing and moves the stage keyboard position to it. Supply the stage keyboard position as the Tab entry row. Up and Down browse rows without changing the model, stage keyboard position, selection or editing target. List hover stays local. The list follows the shared component's focus and activation rules.

### Renaming

In Select Layer, enable [inline rename](../../../../design-system/side-sheet/list/spec.md#inline-rename) on every layer row regardless of selection. The row’s pencil and F2 on the focused row edit the stored name, including its original spacing and without a generated suffix. The shared list handles focus, submission and cancellation. Renaming never activates the row or changes the selection, stage keyboard position or active editing layer.

Limit input to the 32 characters allowed by the [model](../../../model/spec.md#constraints). On submission, trim the proposed text and update only the name of the layer identified by the submitted row ID. A blank result keeps the previous name. Duplicate stored names are valid. Recompute the list and stage labels using the layer list’s display rules. [Selection tools](../../../selection/tools/spec.md) skip mode shortcuts during text entry.

### Cockpit options

Cockpit options sits below the layer list and scrolls with the Layers pane. Enable it only for a non-empty selection containing only cockpits. Otherwise keep its controls visible, disabled and without values.

Use the Design System [Choices](../../../../design-system/choices/spec.md) `SegmentedControl`, labelled `Cockpit`, to choose a [catalog master](../../../../design-system/cockpits/spec.md#manufacturer-cockpits). Use the catalog display names as segment labels, in this order by master ID: `aegis`, `aegis-advance-mk2`, `daehan`, `lhi`.

When enabled, check the segment for the shared master ID if all selected cockpits use it. If the IDs differ, show `Mixed` beside the group and leave all segments unchecked and available. When disabled, leave all segments unchecked and disabled, without `Mixed`. Choosing a master updates every selected cockpit. If a cockpit's name equals its previous master's [default name](../../../model/spec.md#constraints), replace it with the new default name; otherwise keep the custom name.

`X` and `Y` are range controls. Each edit changes one axis.

| Control | Centre position | Range (inclusive) | Step | Unit |
| --- | --- | --- | --- | --- |
| `X` | Signed offset from the centreline (`0` on the centreline, positive to starboard). | `-64` to `64` | `0.25` | `u` |
| `Y` | Negative forward, positive aft. | `-64` to `64` | `0.25` | `u` |

### Circle options

Enable the Circle controls for a non-empty selection containing only circles. Otherwise keep them visible and disabled. X and Y use the same centre coordinates, ranges and steps as [Cockpit options](#cockpit-options). Radius ranges from 0.25 to 64 u in 0.25 u steps. Each range edit sets that property on every selected circle. For differing values, show Mixed with the knob at their arithmetic mean. The shading control offers Raised and Recessed. It shows the common setting or Mixed with neither checked. Changing it updates only shading. [Color](../../color/spec.md) owns the colormap chooser.

### Mesh transform

The `Mesh` section sits alongside Cockpit below the layer list and scrolls with the Layers pane. Enable its controls only when the selection is non-empty, contains only meshes and holds at least one node across those meshes. Otherwise keep both controls visible and disabled. They affect mesh nodes only.

| [`RingSlider`](../../../../design-system/inputs/spec.md#ring-slider) | Range (inclusive) | Step | Unit | Rest | Effect on every node in the selected meshes |
| --- | --- | --- | --- | --- | --- |
| `Scale` | `50` to `200` | `5` | `%` | `100%` | Multiply `x` and `y` by the same factor about the CAD origin `(0, 0)`. Keep `z` unchanged. |
| `Move Y` | `-64` to `64` | `0.25` | `u` | `0 u` | Add the offset to `y`, negative forward and positive aft. Keep `x` and `z` unchanged. |

These controls show the applied relative percentage or offset, not a stored property or `Mixed`, and act directly on stored node coordinates. Each pointer update transforms the coordinates from the start of that drag, not from its previous update. Releasing the pointer keeps the edited coordinates and returns the control to rest. A single keyboard step applies `95%` or `105%` for Scale, or `−0.25 u` or `+0.25 u` for Move Y, to the current coordinates and then returns the control to rest.

Clamp to one factor or offset for the whole selection, not per node. For Scale, limit the factor so every node stays within the signed [X and Y bounds](../../body-shaping/spec.md#blueprint) and every mirrored node keeps `|x| >= 0.25`. For Move Y, limit the offset so every node stays within the Y bounds. The applied factor or offset can fall between control steps. Neither transform snaps the resulting coordinates; both preserve mirror symmetry, edge-lock ratios `t` and panel flatness.

### Constraints

The order is the one order Model keeps for all layers.

| Rule | Behaviour |
| --- | --- |
| Where a new layer goes | With no layer selected, the new layer goes last in the order, which is topmost. Otherwise it goes directly after the selected layer that is latest in the order. |
| After adding a layer | Replace the selection with the new layer and move the layer keyboard position to it. [Layer selection](../spec.md#blueprint) makes it the active editing layer. A new mesh has no hit area and no frame; the stage shows the [empty mesh marker](../spec.md#blueprint) for it. It is valid under Model's Empty mesh rule. |
| After Delete layer | Clear selection. Move the stage keyboard position to the deleted layer's next neighbour in model order, or the previous neighbour at the end. Clear the position if the model is empty. Keep a surviving active editing layer. If the active layer was deleted, use the [opening-layer rule](../../spec.md#active-editing-layer) and leave its replacement unselected. Focus stays on the control that invoked deletion. |
| Raise | Each selected layer moves to directly after the nearest unselected one after it. One with no unselected layer after it stays where it is, so a selected block at the end of the order stays. The selected ones keep their order among themselves, and so do the unselected ones. |
| Lower | The mirror of Raise: each selected layer moves to directly before the nearest unselected one before it, and a selected block at the start of the order stays. |
| What a move keeps | Raise and Lower change only the order. The selection, the keyboard position's layer, every identity, every name, every node position, every face and every panel stay as they were. A moved mesh's nodes and faces follow it under Model's [Mesh order](../../../model/spec.md#constraints) rule. |
| Result | Layer commands, cockpit and circle option edits, mesh transforms and each committed rename change the model at once. Stage drawing, layer selection's topmost hit and keyboard traversal, and the layer list follow it. The [Previews](../../../previews/spec.md), workspace autosave and the [SVG master](../../../export/spec.md) read the same model. |

## Scenarios

```gherkin
Feature: Layers pane

  Scenario: Add a mesh with nothing selected
    Given Select Layer is active with nothing selected and the order is hull, cockpit
    Then Add mesh, Add cockpit, Add circle, Raise, Lower and Delete layer are the only commands, in that order above the list
    And only Add mesh, Add cockpit and Add circle are available
    When I choose Add mesh
    Then the order is hull, cockpit, new mesh and the new mesh is the first row of the layer list
    And the new mesh has no nodes and no faces and an identity no other element has
    And only the new mesh is selected, shown by its row and by the empty mesh marker on the stage
    And the new mesh's row is marked Editing
    And the stage shows the same artwork as before

  Scenario: Add a mesh above the selected lower mesh
    Given Select Layer is active and the order is hull, fin, cockpit
    And only the hull is selected
    When I choose Add mesh
    Then the order is hull, new mesh, fin, cockpit
    And only the new mesh is selected and the keyboard position is on it
    When I press ArrowRight in the stage selector
    Then only the fin is selected

  Scenario: Add a mesh above the topmost of several selected
    Given Select Layer is active and the order is hull, fin, cockpit
    And the hull and the fin are both selected
    When I choose Add mesh
    Then the order is hull, fin, new mesh, cockpit

  Scenario: Resize a circle from the keyboard
    Given I have just chosen Add circle above a selected mesh
    Then only the circle is selected and its row shows Editing
    When I press Home on Radius
    Then the radius is 0.25 u
    When I press End on Radius and choose Recessed
    Then the circle has radius 64 u and recessed shading at the same centre

  Scenario: Add a cockpit above the latest selected layer
    Given Select Layer is active and the model order is hull, fin, plate, cockpit
    And the fin and hull are selected, with the hull selected last
    When I choose Add cockpit
    Then the order is hull, fin, new cockpit, plate, cockpit
    And the new layer uses `aegis` and its catalog display name, centred at `x = 0`, `y = 0` with a fresh identity
    And only the new cockpit is selected and marked Editing, with the keyboard position on it

  Scenario: Replace mixed Aegis masters without losing a custom name
    Given Select Layer is active with an `aegis` layer using its default name and an `aegis-advance-mk2` layer named `Nose glass` both selected
    Then Cockpit shows Mixed with no segment checked
    When I choose the segment for `aegis-advance-mk2`
    Then both cockpits use that master and its segment is checked
    And the first layer takes that master's default name and the second keeps `Nose glass`
    When I choose the segment for `daehan`
    Then both cockpits use that master and its segment is checked
    And the first layer takes that master's default name and the second keeps `Nose glass`

  Scenario: Set a shared X from a mixed value
    Given Select Layer is active with two selected cockpits centred at `x = -2` and `x = 1`
    Then X shows Mixed with the knob at `-0.5`
    When I focus X and press ArrowUp
    Then both cockpits are at `x = -0.25` and their Y positions and selection are unchanged

  Scenario: Set cockpit coordinates at the editing bounds
    Given Select Layer is active with one cockpit selected
    When I press Home on X and End on Y
    Then the cockpit is centred at `x = -64`, `y = 64`

  Scenario: Delete a selected mesh while another layer is active
    Given the stage order is Hull, fin, cockpit and only the fin is selected
    And the cockpit remains active after I Shift-added and Shift-removed it on the stage
    When I choose Delete layer
    Then the fin and its geometry disappear and the selection is empty
    And the order is Hull, cockpit with the cockpit marked Editing and at the stage keyboard position
    And Delete layer retains focus and becomes unavailable

  Scenario: Keep a stage multi-selection in the pane
    Given I have selected a mesh and Shift-added a cockpit on the stage
    And the cockpit row has focus above the mesh row
    When I browse to a different row with ArrowDown
    Then both layers stay selected and only the cockpit shows Editing
    And Delete layer, Cockpit options and Mesh controls are unavailable

  Scenario: Delete the final mesh
    Given only Hull remains and it is selected
    When I choose Delete layer
    Then the model and list are empty, the stage shows No active layer and the list has no Tab stop
    And only Add mesh, Add cockpit and Add circle are available

  Scenario: Enable transforms for a mesh selection with nodes
    Given Select Layer is active with nothing selected
    Then Scale and Move Y are visible but disabled
    When I select only a mesh with no nodes
    Then both controls remain disabled
    When I Shift-add a mesh that has nodes but no faces
    Then Scale is enabled at 100% and Move Y is enabled at 0 u

  Scenario: Scale from the start of the drag without snapping
    Given I have selected a mesh whose mirrored node pair is at `x = ±4.25`, `y = 3`, `z = 2`
    And another mesh and a cockpit are unselected
    When I drag Scale through 150% to 125%
    Then the pair moves live and ends at `x = ±5.3125`, `y = 3.75`, `z = 2`
    And the other mesh and the cockpit do not move
    When I release the pointer
    Then Scale returns to 100% without moving the pair
    When I focus Scale and press ArrowUp
    Then the pair moves to `x = ±5.578125`, `y = 3.9375`, `z = 2` and Scale returns to 100%

  Scenario: Limit one scale factor across selected meshes
    Given I have selected two meshes whose only nodes are a mirrored pair each at `x = ±50` and `x = ±10.25`, all at `y = 0`
    When I drag Scale to request 150%
    Then Scale shows 128% and the pairs are at `x = ±64` and `x = ±13.12` respectively

  Scenario: Stop a mirrored pair short of the centreline
    Given I have selected a mesh whose only nodes are a mirrored pair at `x = ±0.4`, `y = 0`
    When I drag Scale to request 50%
    Then Scale shows 62.5% and the pair is at `x = ±0.25`

  Scenario: Move a mesh fore and aft from the start of the drag
    Given I have selected a mesh whose only node is at `x = 0`, `y = 10`, `z = 2`
    When I drag Move Y to `+2 u` and then to `-1 u`
    Then the node moves aft to `y = 12` and then forward to `y = 9`, keeping `x` and `z`
    When I release the pointer
    Then Move Y returns to `0 u` without moving the node
    When I focus Move Y and press ArrowUp
    Then the node moves to `y = 9.25` and Move Y returns to `0 u`

  Scenario: Clamp a requested Y shift for the whole selection
    Given I have selected two meshes whose only nodes are on the centreline at `y = 63.875` and `y = 10` respectively
    When I drag Move Y to request `+0.25 u`
    Then Move Y shows an offset of `+0.125 u`
    And the nodes are at `y = 64` and `y = 10.125` respectively

  Scenario: Build faces into the new mesh
    Given the order is hull, fin and I have just chosen Add mesh with only the hull selected
    When I choose Add Face and place three points on empty stage positions over the hull
    Then the new faces and their nodes belong to the new mesh
    And they draw over the hull and under the fin
    And in the model's node order the new nodes come after the hull's nodes and before the fin's nodes

  Scenario: Raise a mesh past a cockpit
    Given Select Layer is active and the order is hull, fin, cockpit
    And only the fin is selected and it shows under the cockpit where they overlap
    When I choose Raise
    Then the order is hull, cockpit, fin
    And the fin shows over the cockpit on the stage
    And a click in their overlap selects the fin
    And only the fin is selected and Raise is unavailable while Lower is available
    And every node, face and panel is as it was and the fin's nodes still come after the hull's nodes

  Scenario: Raise a selection whose top element is already topmost
    Given Select Layer is active and the order is hull, fin, plate, cockpit
    And I selected the hull, Shift-added the cockpit, then Shift-added and Shift-removed the plate
    When I choose Raise
    Then the order is fin, hull, plate, cockpit
    When I choose Raise again
    Then the order is fin, plate, hull, cockpit
    And the hull and the cockpit are still selected and Raise is unavailable
    And the plate is still the active editing layer

  Scenario: Raise two neighbours together
    Given Select Layer is active and the order is hull, fin, plate, cockpit
    And the hull and the fin are both selected
    When I choose Raise
    Then the order is plate, hull, fin, cockpit

  Scenario: Lower a mesh to the bottom
    Given Select Layer is active and the order is hull, fin, cockpit
    And only the fin is selected
    When I choose Lower
    Then the order is fin, hull, cockpit and the hull shows over the fin where they overlap
    And in the model's node and face orders the fin's nodes and faces come before the hull's
    And Lower is unavailable and Raise is available
    When I try to choose Lower
    Then the order is still fin, hull, cockpit

  Scenario: Offer no move without a selection
    Given Select Layer is active with the fin selected and the order is hull, fin, cockpit
    When I press Escape in the stage selector
    Then Raise and Lower are unavailable and Add mesh is available
    When I press Enter in the stage selector
    Then only the fin is selected and Raise and Lower are available

  Scenario: Offer no move for the only element
    Given Select Layer is active and the model holds only the hull, with nothing selected
    When I click the hull on the stage
    Then only the hull is selected
    And Raise and Lower are unavailable and Add mesh is available

  Scenario: Restore the order from autosave
    Given the order is hull, fin, cockpit
    And I have raised the fin and then added a mesh with only the hull selected
    And the workspace has autosaved
    When I reload ShipCAD in the same browser
    Then the order is hull, new mesh, cockpit, fin
    And every mesh and cockpit has the identity it had before, and the new mesh still has no nodes and no faces
    When I activate Select Layer
    Then the hull's row, not the new mesh's row, is marked Editing
    And the stage status names the hull

  Scenario: Read the layers topmost first
    Given the order is hull, fin, cockpit, with their default names
    When I choose Select Layer on the rail
    Then the layer list is below the commands and its rows read LHI cockpit, Mesh 2, Hull from the top

  Scenario: Browse before selecting from the list
    Given only the fin is selected and its row has focus below the cockpit
    When I press ArrowUp
    Then the cockpit row has focus and only the fin shows selection and Editing
    When I press Enter
    Then only the cockpit is selected, its row shows Editing and the stage frames it
    When I click the fin row
    Then only the fin is selected and marked Editing

  Scenario: Select a mesh the stage cannot reach
    Given Select Layer is active and the hull's drawn shape lies wholly under the plate
    When I click the hull's row
    Then only the hull is selected and marked Editing, and the stage frames it under the plate

  Scenario: Select an empty mesh by keyboard
    Given Hull is selected and its row has focus below an empty fin mesh
    When I press ArrowUp and Enter
    Then only the fin is selected and marked Editing and the stage shows its empty mesh marker

  Scenario: Reorder the rows with Raise
    Given Select Layer is active and the rows read cockpit, fin, hull from the top
    And only the hull is selected
    When I choose Raise
    Then the rows read cockpit, hull, fin from the top and the hull's row still shows selected

  Scenario: Rename an unselected layer after browsing to it
    Given Select Layer is active and only Hull is selected and marked Editing
    When I browse to Fin and press F2
    Then the field in that row contains Fin with the name selected
    When I type Port fin and press Enter
    Then the list row and stage option both read Port fin
    And only Hull is selected and marked Editing, and Port fin has keyboard focus in the list

  Scenario: Name a new mesh
    Given the model holds meshes named Hull, Mesh 2 and Mesh 4
    When I choose Add mesh
    Then the new mesh is named Mesh 3
    When I choose Add mesh again
    Then that mesh is named Mesh 5

  Scenario: Rename a mesh
    Given Select Layer is active and a mesh is named Mesh 2
    When I select its row and click its pencil
    Then the row shows a text field with Mesh 2 selected in it
    When I type Port fin and press Enter
    Then the Port fin row has keyboard focus
    And the mesh has the identity, the place in the order and the selected state it had before
    And its row is still marked Editing and the stage status now shows Port fin
    When the workspace autosaves and I reload ShipCAD in the same browser
    Then the mesh is still named Port fin

  Scenario: Rename from the keyboard without leaving the tool
    Given Select Layer is active and I have just clicked the row of a cockpit named LHI cockpit
    When I press F2, type `  Nose glass  ` and press Enter
    Then the cockpit is named `Nose glass` without the surrounding spaces
    When I press F2, type S and M and click another row
    Then the cockpit is named SM and Select Layer is still active

  Scenario: Cancel a rename
    Given Select Layer is active and I am renaming a mesh named Hull with Keel typed in the field
    When I press Escape
    Then the Hull row has keyboard focus, and the layer selection is as it was

  Scenario: Reject a blank name
    Given Select Layer is active and I am renaming a mesh named Hull
    When I replace the text with three spaces and press Enter
    Then the mesh is still named Hull

  Scenario: Stop at the longest name
    Given Select Layer is active and I am renaming a mesh
    When I type 40 characters and press Enter
    Then the mesh's name is the first 32 of them

  Scenario: Distinguish duplicate names when a numbered name is already in use
    Given the meshes in model order are named Hull, Fin and Hull (2)
    When I rename Fin to Hull
    Then the row labels from the top are Hull (2), Hull (3) and Hull
    And each visible label names the same mesh in the accessible list and the stage selector
    When I select Hull (3) and click its pencil
    Then only that mesh is selected and marked Editing, the stage status uses Hull (3) and the rename field contains Hull
```
