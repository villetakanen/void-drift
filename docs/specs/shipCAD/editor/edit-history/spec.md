---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-19T15:06:34Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-19T15:09:36Z"
---

# Edit history

## Context

Autosave replaces the previous model after each accepted edit. Edit history makes those changes reversible without requiring manually saved copies.

## Blueprint

The [Editor](../spec.md) keeps model history in memory per design, independent of workspace state. [Selection tools](../../selection/tools/spec.md) defines text-entry controls for shortcut handling. Persisted design data and exported SVGs exclude history.

## Scenarios

```gherkin
Feature: Edit history

  Rule: Undo and Redo act on complete model edits in the active design

    Scenario: Recover a layer across design switches
      Given I delete a layer with artwork from Design 1
      When I choose Undo beside the ShipCAD title
      Then the layer returns with its artwork in its original position in model order
      When I edit Design 2 and return to Design 1
      And I choose Redo beside the title
      Then Design 1 matches the ship immediately after deletion
      And each restoration revalidates selections, refreshes previews and autosaves the restored design
      When I reload
      Then Design 1 opens with the layer deleted and Design 2 retains its own edit
      And both designs start with Undo and Redo disabled

    Scenario: Inspect and invoke the next action
      Given my only edit is a node move
      When I hover over or focus Undo
      Then it shows “Undo move node” and has that accessible name
      And the disabled Redo control is labelled “Redo”
      When I press Cmd+Z or Ctrl+Z with a range input focused
      Then Undo is disabled and labelled “Undo”
      And Redo shows “Redo move node” on hover or focus and has that accessible name
      When I press Cmd+Shift+Z, Ctrl+Shift+Z or Ctrl+Y outside a text-entry control
      Then the node move returns
      When I use a history shortcut in a text-entry control, including a number input
      Then the control retains native shortcut handling and model history stays in place

    Scenario: Commit a continuous edit on release
      Given I am dragging geometry or adjusting a model slider
      When I move through intermediate values
      Then the model and previews follow the gesture and the saved design retains its starting value
      When I release at a changed value
      Then the completed edit autosaves and one Undo restores the starting model

    Scenario: Adjust a model control from the keyboard
      Given a model slider has keyboard focus
      When I make two discrete keyboard adjustments that change its value
      Then the first Undo restores the value after the first adjustment
      And the second Undo restores the starting value

    Scenario: Submit a typed value
      Given I am editing a typed model value
      When the control accepts my changed submission by Enter, Tab or leaving the field according to its submission rules
      Then one Undo restores the value before typing
      When I type another value and press Escape before submitting
      Then the control cancels the draft and history stays in place

    Scenario Outline: Interrupt a continuous gesture
      Given the active design has a <command> action and I have started dragging selected geometry
      When I invoke <command> during the drag
      Then the model and previews return to the start of the drag and the saved design stays untouched
      And my selection and both history sequences stay in place
      When I invoke <command> again
      Then the editor performs the pending <command> action

      Examples:
        | command |
        | Undo    |
        | Redo    |

    Scenario: Escape cancels the gesture first
      Given I am dragging selected geometry
      When I press Escape
      Then the model and previews return to the starting geometry with the selection intact
      And the saved design and history stay in place
      When I press Escape again
      Then the current tool handles Escape as usual

    Scenario Outline: Preserve the exact history on both sides of the current model
      Given I successively rename a layer, move a node, recolour a layer and adjust lighting
      And I undo the lighting and colour changes
      When I <action>
      Then successive Undo actions reverse the node move and rename, in that order
      And successive Redo actions restore the rename, node move, colour and lighting, in that order

      Examples:
        | action |
        | attempt a rejected edit |
        | cancel a gesture |
        | release a gesture at its original value |
        | submit an unchanged value |
        | change tool, selection, zoom, pan, preview or reference |

    Scenario: Branch in one design
      Given both designs have a rename followed by a node move and a colour change
      And I have undone the last two edits in each
      When I accept a lighting change in Design 1
      Then Design 1 has Redo disabled and successive Undo actions reverse the lighting and rename
      When I switch to Design 2
      Then Undo still reverses the rename and successive Redo actions restore the rename, node move and colour

    Scenario: Restore a model with the current workspace
      Given the active tool has pending Add Face points, a deletion confirmation or temporary aim
      When I step through history
      Then the editor discards the pending input before restoring the model
      And my current workspace settings survive and selections are revalidated against the restored model
      And the current active layer stays active if it survives, including when a previously deleted layer returns
      And if the current active layer disappears, the editor uses its opening-layer rule

    Scenario Outline: Restore every effect of one edit
      Given I complete <edit>
      When I undo once
      Then the entire model matches its state before the edit
      When I redo once
      Then the entire model matches the completed edit

      Examples:
        | edit |
        | a mirrored wing reshape affecting several nodes |
        | a transform of multiple selected meshes |
        | a layer rename |
        | a layer colour change |
        | a lighting adjustment |
        | a stabilizer edit |

    Scenario Outline: Retain the latest 100 actions per design
      Given I complete <count> successive edits in one design
      When I undo until Undo is disabled
      Then the ship matches its state after <remaining> edits

      Examples:
        | count | remaining |
        | 100   | 0         |
        | 101   | 1         |
```
