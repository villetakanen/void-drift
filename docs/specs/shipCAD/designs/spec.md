---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-12T17:06:29Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-12T17:29:03Z"
---

# Designs

## Context

A [ShipCAD](../spec.md) workspace can hold several designs. Each keeps its own model, so work on one can continue without replacing another.

## Blueprint

The [Designs sheet](../workbench/side-sheets/spec.md) lists designs in creation order as `Design 1`, `Design 2`, and so on. It marks the active design.

Selecting a design makes its [model](../model/spec.md) active in the [editor](../editor/spec.md#changing-designs), [previews](../previews/spec.md), and [SVG export](../export/spec.md). `Add a Design` creates and activates a design containing only one empty mesh named `X`.

ShipCAD saves each design independently and reopens the last active design when available.

### Library migration

The semantic-version editor stores its library under `void-drift.ship-cad.designs.semver`. Numeric-only editors use `void-drift.ship-cad.designs` and can remove a design when its version is a string. Keep both that key and the earlier single-design autosave read-only in the semantic-version editor.

Only when the new key is absent, copy the old library forward in one complete destination write. Preserve design IDs, creation order, active selection when restorable, and unsupported model strings verbatim. Convert valid legacy models using [File format](../model/file-format/spec.md#conversion-and-migrations). If only the earlier autosave exists, use the first design slot. A failed read or migration write leaves the sources intact and reports the storage failure. If the initial read of the destination or a required source fails, keep every action in memory, including creating, editing and switching designs. Block all destination writes until a successful read establishes which library to use and any required migration can write the complete library. Retry on reopening if the destination is absent. Once the new key exists, use it exclusively, including when its contents cannot be read. Edits in the two libraries remain independent.

If the source contains no valid or unsupported entries, finish migration by writing the destination envelope with an empty designs array and a null active ID. Keep this same envelope when invalid-data cleanup removes the final destination entry. Its presence records completed migration across reloads. Never delete it to represent an empty library. Keep unsupported entries even when none can open.

### Constraints

| Boundary | Rule |
| --- | --- |
| Local library | Designs are local to the same browser and origin in `localStorage`, without accounts or cross-tab merging. The version 1 library envelope holds each model as an opaque JSON string. Its version is independent of the [canonical model JSON](../model/file-format/spec.md). |
| Autosave | ShipCAD saves a new design on creation and saves accepted model changes to the design being edited, including the first accepted edit after a rejected save is discarded. |
| Restore | Remember the active design in the local library. On opening, use the [File format decoder](../model/file-format/spec.md#decoding-and-normalization) to reopen the last active design if its model can be restored, or another restorable design otherwise. If no model can be restored, ShipCAD opens the [seeded model](../editor/body-shaping/spec.md) without saving it. |
| Unsupported format | If [File format](../model/file-format/spec.md#classification) classifies a save as unsupported, tell the designer its format version is unsupported. Leave the saved document untouched; do not discard it or let edits to a fallback model autosave over it. |
| Readable invalid data | Remove a readable save that [File format](../model/file-format/spec.md#classification) confirms is invalid. |
| Storage failure | A failed read or unexpected validation error does not establish invalidity and does not trigger removal. If reading, removing or writing fails, the designer can keep editing and ShipCAD tells them their changes are not being saved. Keep accepted edits that fail to autosave in memory for their design so switching away and back within the page session does not lose them. Edits kept only in memory do not survive a reload. |

## Scenarios

```gherkin
Feature: Designs

  Scenario: Start a second design without copying the first
    Given I have a design with visible geometry
    When I choose Add a Design
    Then the Designs sheet offers Design 1 followed by Design 2, with Design 2 active
    And Design 2 starts with only an empty mesh named `X`
    And the stage, visible previews and SVG export use the new design's model, not the first design's model

  Scenario: Switch between independently autosaved models
    Given Design 1 and Design 2 have different geometry and light settings
    When I make an accepted edit to Design 1 and then to Design 2 and reopen ShipCAD in the same browser at the same origin
    Then both designs are available without manual saving or loading
    And Design 2 is active with its edited model
    When I choose each design in turn
    Then the stage, visible previews and SVG export use that design's edited model, not the other design's model

  Scenario: Preserve the pre-versioning autosave
    Given this browser has a valid unversioned ShipCAD autosave and no design library
    When I open ShipCAD at the same origin
    Then the first design contains the converted model from the legacy autosave
    And the converted model is stored in the library

  Scenario Outline: Reopen a completed empty library before editing
    Given <event> leaves no valid or unsupported design in the destination
    When I reload before accepting an edit
    Then the destination still contains an empty designs array and a null active ID
    And ShipCAD opens the unsaved seed without copying the legacy library again

    Examples:
      | event |
      | initial migration from a library containing only invalid entries |
      | removal of the final invalid entry in an existing semantic-version library |

  Scenario: Recover a library after a failed source read
    Given the new key is absent and the browser refuses to read the old library
    When storage becomes writable and I edit the fallback, add a design and switch between designs
    Then my edits remain available in this session and the new key stays absent
    When I reopen ShipCAD and the old library can be read
    Then ShipCAD copies the complete old library and restores its active design

  Scenario: Reopen the numeric editor after editing the copy
    Given the semantic-version editor copied the numeric library and changed the active design's light
    When a numeric-only editor reopens and edits the original design
    Then it can read its numeric copy
    And the semantic-version editor reopens its own design with the edited light

  Scenario: Preserve a save with an unsupported format version
    Given the only saved design has a well-formed model document with version `"2.0.0"`
    When I open ShipCAD with support for major 1 only
    Then the seeded model opens and ShipCAD reports that the saved model's format version is unsupported, not that the save is corrupt
    When I make an accepted edit to the seeded model
    Then the original saved document is still in storage unchanged

  Scenario: Open with a rejected autosave
    Given storage is accessible and File format classifies the only saved model as invalid
    When I open ShipCAD
    Then the seeded model opens and the rejected model is removed without saving the seed
    When I make an accepted model edit
    Then ShipCAD saves the edited model

  Scenario Outline: Keep editing when storage fails on opening
    Given <storage failure> and no other model can be restored
    When I open ShipCAD
    Then the seeded model opens and I can edit it
    And ShipCAD tells me my changes are not being saved

    Examples:
      | storage failure |
      | the browser refuses to read the saved model |
      | ShipCAD reads an invalid saved model but the browser refuses to remove it |

  Scenario: Keep editing when a save fails
    Given the browser refuses to write the saved model
    When I make a valid model edit
    Then the live model changes and ShipCAD tells me my changes are not being saved
    When I switch to another design and return without reloading the page
    Then the edited model is still live
```
