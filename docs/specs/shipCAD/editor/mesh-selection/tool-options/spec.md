---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T04:48:22Z"
verified: []
---

# Mesh options

## Context

Faces of one mesh never overlap in plan, so a ShipCAD ship gets its layers from separate meshes and placed cockpits, each drawn over the ones before it in the [Model](../../../model/spec.md#constraints)'s order. Mesh options is the content of the [Tool options](../../tool-options/spec.md) pane while Select Mesh is active. It holds the commands that add a layer and change which layer draws over which, and a list that shows every layer by name.

The stage cannot show the whole stack: a mesh covered by another, or one with no faces, has nothing to click. The list gives each mesh and cockpit a row whatever it draws, topmost first as the layers panels of Illustrator and Inkscape do, so the order can be read and any layer selected. Names tell the rows apart; they label and never identify.

A new mesh has no faces, so nothing on the stage can be clicked to select it. Add mesh therefore both selects the mesh it makes and makes it the [active editing layer](../../spec.md#active-editing-layer). The new mesh goes directly above the selection and Raise and Lower move one step at a time, as the layer and arrange commands of Illustrator and Inkscape do.

## Blueprint

Mesh options is three command buttons from the Design System's [Actions](../../../../design-system/actions/spec.md), in this order, followed by the layer list. Model owns identities, names, the orders and what a valid mesh is; Mesh options owns the commands, the list and renaming. The commands act on the meshes and cockpits selected in [Mesh selection](../spec.md) and treat the two alike.

| Command | Available when | Effect |
| --- | --- | --- |
| `Add mesh` | Always. | Adds a mesh with no nodes and no faces, a fresh identity under Model's [identity rules](../../../model/spec.md#constraints) and the default name Model's Name rule gives a new mesh. |
| `Raise` | At least one selected mesh or cockpit has an unselected one after it in the order. | Moves selected meshes and cockpits one step later in the order, so they draw over one more. |
| `Lower` | At least one selected mesh or cockpit has an unselected one before it in the order. | Moves selected meshes and cockpits one step earlier in the order, so they draw under one more. |

An unavailable command stays in the pane, shown as unavailable, and choosing it changes nothing. The commands have no value, so Tool options' Value shown and Edit rules do not apply to them; its Keyboard and Collapsed sheet rules do. Raise and Lower follow its Shared selection rule. Add mesh is the exception to that rule: it replaces the mesh selection.

### Layer list

The layer list has one row for every mesh and cockpit in the model, including meshes without faces. The first row is the last element in the order, which is the topmost drawn, and the last row is the first. Each row shows the element's name. The list is named `Meshes and cockpits` for assistive technology. The Design System has no list primitive and no text field primitive; the list and its rename field are native elements styled with Design System tokens.

| Input | Effect |
| --- | --- |
| Click a row | Replaces the mesh selection with that mesh or cockpit and gives the list focus. |
| Shift-click a row | Toggles that mesh or cockpit in the mesh selection. |
| Pointer over a row | Sets the shared hover candidate to that mesh or cockpit. Leaving the row clears it. |
| Double-click a row | Starts renaming it. |
| `ArrowUp`, `ArrowDown` with the list focused | Replaces the selection with the mesh or cockpit one row above or below the keyboard position, and stops at the first and last rows. |
| `Home`, `End` with the list focused | Replaces the selection with the first or last row's mesh or cockpit. |
| `Enter` with the list focused | Starts renaming the row at the keyboard position. |

| Rule | Behaviour |
| --- | --- |
| One selection | The rows show the shared [Selection](../../../selection/spec.md): each row is unselected, selected, hovered or selected-and-hovered exactly as its mesh or cockpit is on the stage, whichever of the stage, the list and the commands made the change. |
| One keyboard position | The list and the Mesh stage selector share Mesh selection's keyboard position. A row click or list key that selects an element moves the position to it, as a stage click does. The list marks the position's row while the list has focus. |
| Order | The rows follow the model's order at once, so Raise, Lower and Add mesh visibly reorder them. |
| Keyboard | The list is one Tab stop after Lower. Its arrow keys follow the rows as shown, so `ArrowUp` there selects the element after the position in the model's order, where the Mesh stage selector's `ArrowUp` selects the one before. Because they select, the list keys are an exception to Tool options' Keyboard rule. `Escape` in the list changes nothing unless a rename is open. |

### Renaming

Renaming replaces the row's name with a text field that holds the current name, selected, and has focus.

| Input | Effect |
| --- | --- |
| `Enter`, or focus leaving the field | Commits: the mesh or cockpit takes the typed text, trimmed of surrounding whitespace, as its name. Text that is blank after trimming keeps the previous name. |
| `Escape` | Cancels: the name stays as it was. |

The field accepts at most the 32 characters Model's [Name](../../../model/spec.md#constraints) rule allows. After `Enter` or `Escape` the list has focus again with the keyboard position on that row. Renaming changes only the name: the selection, the order and every identity stay, and a name may repeat another's. [Selection tools](../../../selection/tools/spec.md) skip mode shortcuts while the field has focus.

### Constraints

The order is the one order Model keeps for meshes and cockpits together.

| Rule | Behaviour |
| --- | --- |
| Where a new mesh goes | With no mesh or cockpit selected, the new mesh goes last in the order, which is topmost. Otherwise it goes directly after the selected mesh or cockpit that is latest in the order. |
| After Add mesh | The mesh selection becomes only the new mesh and Mesh selection's keyboard position moves to it. The new mesh becomes the active editing layer independently of that selection. The new mesh has no hit area and no frame; the stage shows Mesh selection's [empty mesh marker](../spec.md#blueprint) for it. It is valid under Model's Empty mesh rule. |
| Raise | Each selected mesh or cockpit moves to directly after the nearest unselected one after it. One with no unselected mesh or cockpit after it stays where it is, so a selected block at the end of the order stays. The selected ones keep their order among themselves, and so do the unselected ones. |
| Lower | The mirror of Raise: each selected mesh or cockpit moves to directly before the nearest unselected one before it, and a selected block at the start of the order stays. |
| What a move keeps | Raise and Lower change only the order. The selection, the keyboard position's mesh or cockpit, every identity, every name, every node position, every face and every panel stay as they were. A moved mesh's nodes and faces follow it under Model's [Mesh order](../../../model/spec.md#constraints) rule. |
| Result | Each command and each committed rename changes the model at once. Stage drawing, Mesh selection's topmost hit and keyboard traversal and the layer list follow it. The [Previews](../../../previews/spec.md), workspace autosave and the exports [ShipCAD](../../../spec.md#constraints) defines read the same model; each owns what it shows or saves of it. |

## Scenarios

```gherkin
Feature: Mesh options

  Scenario: Add a mesh with nothing selected
    Given Select Mesh is active with nothing selected and the order is hull, cockpit
    Then Add mesh, Raise and Lower are in the Tool options pane in that order, above the layer list
    And Add mesh is available while Raise and Lower are unavailable
    When I choose Add mesh
    Then the order is hull, cockpit, new mesh and the new mesh is the first row of the layer list
    And the new mesh has no nodes and no faces and an identity no other element has
    And only the new mesh is selected, shown by its row and by the empty mesh marker on the stage
    And the layer indicator identifies the new mesh as active
    And the stage shows the same artwork as before

  Scenario: Add a mesh above the selected lower mesh
    Given Select Mesh is active and the order is hull, fin, cockpit
    And only the hull is selected
    When I choose Add mesh
    Then the order is hull, new mesh, fin, cockpit
    And only the new mesh is selected and the keyboard position is on it
    When I press ArrowRight in the Mesh stage selector
    Then only the fin is selected

  Scenario: Add a mesh above the topmost of several selected
    Given Select Mesh is active and the order is hull, fin, cockpit
    And the hull and the fin are both selected
    When I choose Add mesh
    Then the order is hull, fin, new mesh, cockpit

  Scenario: Build faces into the new mesh
    Given the order is hull, fin and I have just chosen Add mesh with only the hull selected
    When I choose Add Face and place three points on empty stage positions over the hull
    Then the new faces and their nodes belong to the new mesh
    And they draw over the hull and under the fin
    And in the model's node order the new nodes come after the hull's nodes and before the fin's nodes

  Scenario: Raise a mesh past a cockpit
    Given Select Mesh is active and the order is hull, fin, cockpit
    And only the fin is selected and it shows under the cockpit where they overlap
    When I choose Raise
    Then the order is hull, cockpit, fin
    And the fin shows over the cockpit on the stage
    And a click in their overlap selects the fin
    And only the fin is selected and Raise is unavailable while Lower is available
    And every node, face and panel is as it was and the fin's nodes still come after the hull's nodes

  Scenario: Raise a selection whose top element is already topmost
    Given Select Mesh is active and the order is hull, fin, plate, cockpit
    And the hull and the cockpit are both selected and the plate is the active editing layer
    When I choose Raise
    Then the order is fin, hull, plate, cockpit
    When I choose Raise again
    Then the order is fin, plate, hull, cockpit
    And the hull and the cockpit are still selected and Raise is unavailable
    And the plate is still the active editing layer

  Scenario: Raise two neighbours together
    Given Select Mesh is active and the order is hull, fin, plate, cockpit
    And the hull and the fin are both selected
    When I choose Raise
    Then the order is plate, hull, fin, cockpit

  Scenario: Lower a mesh to the bottom
    Given Select Mesh is active and the order is hull, fin, cockpit
    And only the fin is selected
    When I choose Lower
    Then the order is fin, hull, cockpit and the hull shows over the fin where they overlap
    And in the model's node and face orders the fin's nodes and faces come before the hull's
    And Lower is unavailable and Raise is available
    When I try to choose Lower
    Then the order is still fin, hull, cockpit

  Scenario: Offer no move without a selection
    Given Select Mesh is active with the fin selected and the order is hull, fin, cockpit
    When I press Escape in the Mesh stage selector
    Then Raise and Lower are unavailable and Add mesh is available
    When I press Enter in the Mesh stage selector
    Then only the fin is selected and Raise and Lower are available

  Scenario: Offer no move for the only element
    Given Select Mesh is active and the model holds only the hull, with nothing selected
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
    And the layer indicator identifies the hull, not the new mesh, as active

  Scenario: Read the layers topmost first
    Given the order is hull, fin, cockpit, with their default names
    When I choose Select Mesh on the rail
    Then the layer list is below Lower and its rows read LHI cockpit, Mesh 2, Hull from the top

  Scenario: Select from the layer list
    Given Select Mesh is active with nothing selected and the order is hull, fin, cockpit
    When I click the fin's row
    Then only the fin is selected, its row shows selected and the stage frames the fin
    When I Shift-click the hull's row
    Then the fin and the hull are both selected and each has its own frame on the stage
    When I Shift-click the fin's row
    Then only the hull is selected
    When I click the cockpit's row
    Then only the cockpit is selected

  Scenario: Keep the list and the stage in step
    Given Select Mesh is active with nothing selected and the order is hull, fin, cockpit
    When I click the cockpit on the stage
    Then the cockpit's row shows selected and no other row does
    When I move the pointer over the hull on the stage
    Then the hull's row shows hovered
    When I move the pointer over the fin's row
    Then the stage shows the fin hovered and the cockpit still selected
    When I move the pointer off the list
    Then nothing is hovered

  Scenario: Select a mesh the stage cannot reach
    Given Select Mesh is active and the hull's drawn shape lies wholly under the plate
    When I click the hull's row
    Then only the hull is selected and the stage frames it under the plate

  Scenario: Reorder the rows with Raise
    Given Select Mesh is active and the rows read cockpit, fin, hull from the top
    And only the hull is selected
    When I choose Raise
    Then the rows read cockpit, hull, fin from the top and the hull's row still shows selected

  Scenario: Move through the rows with the keyboard
    Given Select Mesh is active and the rows read cockpit, fin, hull from the top
    And I have just clicked the fin's row
    When I press ArrowUp
    Then only the cockpit is selected and the list keeps focus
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
    Given Select Mesh is active and a mesh is named Mesh 2
    When I double-click its row
    Then the row holds a text field with Mesh 2 selected in it
    When I type Port fin and press Enter
    Then the row reads Port fin and the list has focus
    And the mesh has the identity, the place in the order and the selected state it had before
    When the workspace autosaves and I reload ShipCAD in the same browser
    Then the mesh is still named Port fin

  Scenario: Rename from the keyboard without leaving the tool
    Given Select Mesh is active and I have just clicked the row of a cockpit named LHI cockpit
    When I press Enter, type `  Nose glass  ` and press Enter
    Then the cockpit is named `Nose glass` without the surrounding spaces
    When I press Enter, type S and M and click another row
    Then the cockpit is named SM and Select Mesh is still active

  Scenario: Cancel a rename
    Given Select Mesh is active and I am renaming a mesh named Hull with Keel typed in the field
    When I press Escape
    Then the mesh is still named Hull, the list has focus and the mesh selection is as it was

  Scenario: Reject a blank name
    Given Select Mesh is active and I am renaming a mesh named Hull
    When I replace the text with three spaces and press Enter
    Then the mesh is still named Hull

  Scenario: Stop at the longest name
    Given Select Mesh is active and I am renaming a mesh
    When I type 40 characters and press Enter
    Then the mesh's name is the first 32 of them

  Scenario: Give two layers the same name
    Given Select Mesh is active and the model holds meshes named Hull and Mesh 2
    When I rename Mesh 2 to Hull
    Then both rows read Hull and clicking either selects only its own mesh
```
