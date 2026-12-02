---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T13:29:27Z"
verified: []
---

# Layers pane

## Context

Faces of one mesh never overlap in plan, so a ShipCAD ship gets its layers from separate meshes and placed cockpits, each drawn over the ones before it in the [Model](../../../model/spec.md#constraints)'s order. The Layers pane in [Tool options](../../tool-options/spec.md) is the single stack for selecting and arranging layers.

The stage cannot show the whole stack: a mesh covered by another, or one with no faces, has nothing to click. The list gives each mesh and cockpit a row whatever it draws, topmost first as the layers panels of Illustrator and Inkscape do, so the order can be read and any layer selected. Names tell the rows apart; they label and never identify.

A new mesh has no faces, so nothing on the stage can be clicked to select it. Add mesh therefore both selects the mesh it makes and makes it the [active editing layer](../../spec.md#active-editing-layer). The new mesh goes directly above the selection and Raise and Lower move one step at a time, as the layer and arrange commands of Illustrator and Inkscape do.

Designers choose a cockpit master, not just a manufacturer: Aegis has two distinct visors. Designers can resize or shift selected hull meshes as a group without moving or resizing the cockpits placed over them.

## Blueprint

The Layers pane is the only layer-management pane in Tool options and appears while Select Layer is active. It holds command buttons from the Design System's [Actions](../../../../design-system/actions/spec.md) in the order below, followed by the layer list and the Cockpit and Mesh sections. Model owns identities, names, order and mesh validity; the Layers pane owns the commands, the list, renaming, cockpit options and mesh transforms. The commands and controls use the shared [layer selection](../spec.md).

| Command | Available when | Effect |
| --- | --- | --- |
| `Add mesh` | Always. | Adds a mesh with no nodes and no faces, a fresh identity under Model's [identity rules](../../../model/spec.md#constraints) and the default name Model's Name rule gives a new mesh. |
| `Add cockpit` | Always. | Adds an `aegis` cockpit with a fresh identity, the default name `Aegis cockpit` and centre `x = 0`, `y = 0`. |
| `Raise` | At least one selected mesh or cockpit has an unselected one after it in the order. | Moves selected meshes and cockpits one step later in the order, so they draw over one more. |
| `Lower` | At least one selected mesh or cockpit has an unselected one before it in the order. | Moves selected meshes and cockpits one step earlier in the order, so they draw under one more. |
| `Remove cockpit` | The selection contains at least one layer and no mesh. | Removes all selected cockpits from the model and the selection. |

An unavailable command stays in the pane, shown as unavailable, and choosing it changes nothing. The commands have no value, so Tool options' Value shown and Edit rules do not apply to them; its Keyboard and Collapsed sheet rules do. Only Add mesh and Add cockpit replace the layer selection.

### Layer list

The layer list has one row for every mesh and cockpit in the model, including meshes without faces. The first row is the last element in the order, which is the topmost drawn, and the last row is the first. Each row shows the layer's editable name. The list is named `Layers` for assistive technology. Accessible option names in both the list and the stage selector use those editable names, distinguish duplicates, and never expose part IDs. Mark the active row `Editing` visibly and to assistive technology, independently of selection, hover and keyboard position. If there is no active layer, no row has the marker. The Design System has no list primitive and no text field primitive; the list and its rename field are native elements styled with Design System tokens.

| Input | Effect |
| --- | --- |
| Click a row | Replaces the layer selection with that layer and gives the list focus. |
| Shift-click a row | Toggles that layer in the layer selection and gives the list focus. |
| Pointer over a row | Sets the shared hover candidate to that mesh or cockpit. Leaving the row clears it. |
| Double-click a row | Starts renaming it. |
| `ArrowUp`, `ArrowDown` with the list focused | Replaces the selection with the mesh or cockpit one row above or below the keyboard position, and stops at the first and last rows. |
| `Home`, `End` with the list focused | Replaces the selection with the first or last row's mesh or cockpit. |
| `Enter` with the list focused | Starts renaming the row at the keyboard position. |
| `Delete` or `Backspace` with the list focused and no rename in progress | Runs `Remove cockpit` when available. |

| Rule | Behaviour |
| --- | --- |
| One selection | The rows show the shared [Selection](../../../selection/spec.md): each row is unselected, selected, hovered or selected-and-hovered exactly as its mesh or cockpit is on the stage, whichever of the stage, the list and the commands made the change. |
| One keyboard position | The list and the stage selector share the layer keyboard position. A row click or list key that selects an element moves the position to it, as a stage click does. Deselecting a row leaves the position where it was. The list marks the position's row while the list has focus. |
| Order | The rows follow the model's order at once, so adding, removing or reordering layers updates the list at once. |
| Keyboard | The list is one Tab stop after the commands. Its arrow keys follow the rows as shown, so `ArrowUp` there selects the element after the position in the model's order, where the stage selector's `ArrowUp` selects the one before. Because they select, the list keys are an exception to Tool options' Keyboard rule. `Escape` in the list changes nothing unless a rename is open. |

### Renaming

Renaming replaces the row's name with a text field that holds the current name, selected, and has focus.

| Input | Effect |
| --- | --- |
| `Enter`, or focus leaving the field | Commits: the mesh or cockpit takes the typed text, trimmed of surrounding whitespace, as its name. Text that is blank after trimming keeps the previous name. |
| `Escape` | Cancels: the name stays as it was. |

The field accepts at most the 32 characters Model's [Name](../../../model/spec.md#constraints) rule allows. After `Enter` or `Escape` the list has focus again with the keyboard position on that row. Renaming changes only the name: the selection, the order and every identity stay, and a name may repeat another's. [Selection tools](../../../selection/tools/spec.md) skip mode shortcuts while the field has focus.

### Cockpit options

Cockpit options sits below the layer list and scrolls with the Layers pane above Backdrop. Enable it only for a non-empty selection of cockpits with no mesh selected. Otherwise keep its controls visible, disabled and without values.

Use the Design System [Choices](../../../../design-system/choices/spec.md) `SegmentedControl`, labelled `Cockpit`, to choose a [catalog master](../../../../design-system/cockpits/spec.md#manufacturer-cockpits). Show these segments in order: `Aegis` (`aegis`), `Aegis/Advance Mk.2` (`aegis-advance-mk2`), `Daehan` (`daehan`) and `LHI` (`lhi`).

When enabled, check the segment for the shared master ID if all selected cockpits use it. If the IDs differ, show `Mixed` beside the group and leave all segments unchecked and available. When disabled, leave all segments unchecked and disabled, without `Mixed`. Choosing a master updates every selected cockpit. If a cockpit's name equals its previous master's [default name](../../../model/spec.md#constraints), replace it with the new default name; otherwise keep the custom name.

`X` and `Y` are range controls under Tool options' [Value shown, Edit and Keyboard rules](../../tool-options/spec.md#constraints). Each edit sets only its own axis.

| Control | Centre position | Range (inclusive) | Step | Unit |
| --- | --- | --- | --- | --- |
| `X` | Signed offset from the centreline (`0` on the centreline, positive to starboard). | `-64` to `64` | `0.25` | `u` |
| `Y` | Negative forward, positive aft. | `-64` to `64` | `0.25` | `u` |

### Mesh transform

The `Mesh` section sits alongside Cockpit below the layer list and scrolls with the Layers pane above Backdrop. Enable its controls only when the selection is non-empty, contains only meshes and holds at least one node across those meshes. Otherwise keep both controls visible and disabled. They never affect a cockpit.

| [`RingSlider`](../../../../design-system/inputs/spec.md#ring-slider) | Range (inclusive) | Step | Unit | Rest | Effect on every node in the selected meshes |
| --- | --- | --- | --- | --- | --- |
| `Scale` | `50` to `200` | `5` | `%` | `100%` | Multiply `x` and `y` by the same factor about the CAD origin `(0, 0)`. Keep `z` unchanged. |
| `Move Y` | `-64` to `64` | `0.25` | `u` | `0 u` | Add the offset to `y`, negative forward and positive aft. Keep `x` and `z` unchanged. |

These controls are exceptions to Tool options' [Value shown and Edit rules](../../tool-options/spec.md#constraints). They show the applied relative percentage or offset, not a stored property or `Mixed`, and act directly on stored node coordinates. Each pointer update transforms the coordinates from the start of that drag, not from its previous update. Releasing the pointer keeps the edited coordinates and returns the control to rest. A single keyboard step applies `95%` or `105%` for Scale, or `−0.25 u` or `+0.25 u` for Move Y, to the current coordinates and then returns the control to rest.

Clamp to one factor or offset for the whole selection, not per node. For Scale, limit the factor so every node stays within the signed [X and Y bounds](../../body-shaping/spec.md#blueprint) and every mirrored node keeps `|x| >= 0.25`. For Move Y, limit the offset so every node stays within the Y bounds. The applied factor or offset can fall between control steps. Neither transform snaps the resulting coordinates; both preserve mirror symmetry, edge-lock ratios `t` and panel flatness.

### Constraints

The order is the one order Model keeps for meshes and cockpits together.

| Rule | Behaviour |
| --- | --- |
| Where a new layer goes | With no mesh or cockpit selected, the new layer goes last in the order, which is topmost. Otherwise it goes directly after the selected layer that is latest in the order. |
| After Add mesh or Add cockpit | Replace the selection with the new layer and move the layer keyboard position to it. [Layer selection](../spec.md#blueprint) makes it the active editing layer. A new mesh has no hit area and no frame; the stage shows the [empty mesh marker](../spec.md#blueprint) for it. It is valid under Model's Empty mesh rule. |
| After Remove cockpit | Move the layer keyboard position to the next remaining layer in model order, or to the previous remaining layer if there is no next one. Clear the position if the model is empty. If the active cockpit was removed, apply the Editor's [opening-layer rule](../../spec.md#active-editing-layer) without selecting the fallback layer. |
| Raise | Each selected mesh or cockpit moves to directly after the nearest unselected one after it. One with no unselected mesh or cockpit after it stays where it is, so a selected block at the end of the order stays. The selected ones keep their order among themselves, and so do the unselected ones. |
| Lower | The mirror of Raise: each selected mesh or cockpit moves to directly before the nearest unselected one before it, and a selected block at the start of the order stays. |
| What a move keeps | Raise and Lower change only the order. The selection, the keyboard position's mesh or cockpit, every identity, every name, every node position, every face and every panel stay as they were. A moved mesh's nodes and faces follow it under Model's [Mesh order](../../../model/spec.md#constraints) rule. |
| Result | Layer commands, cockpit option edits, mesh transforms and each committed rename change the model at once. Stage drawing, layer selection's topmost hit and keyboard traversal, and the layer list follow it. The [Previews](../../../previews/spec.md), workspace autosave and the exports [ShipCAD](../../../spec.md#constraints) defines read the same model; each owns what it shows or saves of it. |

## Scenarios

```gherkin
Feature: Layers pane

  Scenario: Add a mesh with nothing selected
    Given Select Layer is active with nothing selected and the order is hull, cockpit
    Then Add mesh, Add cockpit, Raise, Lower and Remove cockpit are the only commands, in that order above the list
    And only Add mesh and Add cockpit are available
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

  Scenario: Add a cockpit above the latest selected layer
    Given Select Layer is active and the model order is hull, fin, plate, cockpit
    And the fin and hull are selected, with the hull selected last
    When I choose Add cockpit
    Then the order is hull, fin, new cockpit, plate, cockpit
    And the new layer is an Aegis cockpit named `Aegis cockpit`, centred at `x = 0`, `y = 0` with a fresh identity
    And only the new cockpit is selected and marked Editing, with the keyboard position on it

  Scenario: Replace mixed Aegis masters without losing a custom name
    Given Select Layer is active with an `aegis` layer named `Aegis cockpit` and an `aegis-advance-mk2` layer named `Nose glass` both selected
    Then Cockpit shows Mixed with no segment checked
    When I choose Aegis/Advance Mk.2
    Then both cockpits use the `aegis-advance-mk2` master and the Aegis/Advance Mk.2 segment is checked
    And the names are `Aegis/Advance Mk.2` and `Nose glass` respectively
    When I choose Daehan
    Then both cockpits use the Daehan master and the Daehan segment is checked
    And the names are `Daehan cockpit` and `Nose glass` respectively

  Scenario: Set a shared X from a mixed value
    Given Select Layer is active with two selected cockpits centred at `x = -2` and `x = 1`
    Then X shows Mixed with the knob at `-0.5`
    When I focus X and press ArrowUp
    Then both cockpits are at `x = -0.25` and their Y positions and selection are unchanged

  Scenario: Set cockpit coordinates at the editing bounds
    Given Select Layer is active with one cockpit selected
    When I press Home on X and End on Y
    Then the cockpit is centred at `x = -64`, `y = 64`

  Scenario: Remove selected cockpits from the Layers list
    Given Select Layer is active and the model order is hull, bow cockpit, aft cockpit, fin
    And both cockpits are selected with the aft cockpit active and at the keyboard position
    When I press Backspace with the Layers list focused and no rename open
    Then both cockpits disappear and nothing is selected
    And the keyboard position is on the fin and the hull is marked Editing

  Scenario: Block cockpit removal and editing in a mixed selection
    Given Select Layer is active with a mesh and a cockpit selected
    When I press Delete with the Layers list focused
    Then both layers remain and both stay selected
    And Remove cockpit, Cockpit options and Mesh controls are visible but disabled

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

  Scenario: Select from the layer list
    Given Select Layer is active with nothing selected and the order is hull, fin, cockpit
    When I click the fin's row
    Then only the fin is selected, its row shows selected and Editing, and the stage frames the fin
    And the list has focus with the keyboard position on the fin
    When I Shift-click the hull's row
    Then the fin and the hull are both selected and each has its own frame on the stage
    And only the hull is marked Editing and the keyboard position moves to the hull
    When I Shift-click the hull's row
    Then only the fin is selected, and the hull keeps the Editing marker and keyboard position
    When I click the cockpit's row
    Then only the cockpit is selected and marked Editing
    And the list keeps focus with the keyboard position on the cockpit

  Scenario: Keep the list and the stage in step
    Given Select Layer is active with nothing selected and the order is hull, fin, cockpit
    When I click the cockpit on the stage
    Then the cockpit's row shows selected and no other row does
    When I move the pointer over the hull on the stage
    Then the hull's row shows hovered
    When I move the pointer over the fin's row
    Then the stage shows the fin hovered and the cockpit still selected
    When I move the pointer off the list
    Then nothing is hovered

  Scenario: Select a mesh the stage cannot reach
    Given Select Layer is active and the hull's drawn shape lies wholly under the plate
    When I click the hull's row
    Then only the hull is selected and marked Editing, and the stage frames it under the plate

  Scenario: Select an empty mesh by keyboard
    Given Select Layer is active with Hull marked Editing and the Layers list focused
    And an empty fin mesh is the first row
    When I press Home
    Then the fin is marked Editing and is the only selected layer
    And the list keeps focus with the keyboard position on the fin

  Scenario: Reorder the rows with Raise
    Given Select Layer is active and the rows read cockpit, fin, hull from the top
    And only the hull is selected
    When I choose Raise
    Then the rows read cockpit, hull, fin from the top and the hull's row still shows selected

  Scenario: Move through the rows with the keyboard
    Given Select Layer is active and the rows read cockpit, fin, hull from the top
    And I have just clicked the fin's row
    When I press ArrowUp
    Then only the cockpit is selected and marked Editing, and the list keeps focus
    When I press ArrowUp again
    Then only the cockpit is selected
    When I press End
    Then only the hull is selected
    When I press Escape
    Then only the hull is selected

  Scenario: Name a new mesh
    Given the model holds meshes named Hull, Mesh 2 and Mesh 4
    When I choose Add mesh
    Then the new mesh is named Mesh 3
    When I choose Add mesh again
    Then that mesh is named Mesh 5

  Scenario: Rename a mesh
    Given Select Layer is active and a mesh is named Mesh 2
    When I double-click its row
    Then the row holds a text field with Mesh 2 selected in it
    When I type Port fin and press Enter
    Then the row reads Port fin and the list has focus
    And the mesh has the identity, the place in the order and the selected state it had before
    And its row is still marked Editing and the stage status now shows Port fin
    When the workspace autosaves and I reload ShipCAD in the same browser
    Then the mesh is still named Port fin

  Scenario: Rename from the keyboard without leaving the tool
    Given Select Layer is active and I have just clicked the row of a cockpit named LHI cockpit
    When I press Enter, type `  Nose glass  ` and press Enter
    Then the cockpit is named `Nose glass` without the surrounding spaces
    When I press Enter, type S and M and click another row
    Then the cockpit is named SM and Select Layer is still active

  Scenario: Cancel a rename
    Given Select Layer is active and I am renaming a mesh named Hull with Keel typed in the field
    When I press Escape
    Then the mesh is still named Hull, the list has focus and the layer selection is as it was

  Scenario: Reject a blank name
    Given Select Layer is active and I am renaming a mesh named Hull
    When I replace the text with three spaces and press Enter
    Then the mesh is still named Hull

  Scenario: Stop at the longest name
    Given Select Layer is active and I am renaming a mesh
    When I type 40 characters and press Enter
    Then the mesh's name is the first 32 of them

  Scenario: Give two layers the same name
    Given Select Layer is active and the model holds meshes named Hull and Mesh 2
    When I rename Mesh 2 to Hull
    Then both rows show the editable name Hull
    And both the stage selector and the list distinguish the two Hull options for assistive technology without using IDs
    When I select each Hull row in turn
    Then only its mesh is selected and marked Editing, and the stage status uses its distinguishing option label
```
