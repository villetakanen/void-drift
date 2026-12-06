---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-06T12:52:09Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-06T12:53:16Z"
---

# Designs

## Context

A [ShipCAD](../spec.md) workspace can hold several designs. Each keeps its own model, so work on one can continue without replacing another.

## Blueprint

The [Designs sheet](../workbench/side-sheets/spec.md) lists designs in creation order as `Design 1`, `Design 2`, and so on. It marks the active design.

Selecting a design makes its [model](../model/spec.md) active in the [editor](../editor/spec.md#changing-designs), [previews](../previews/spec.md), and [SVG export](../export/spec.md). `Add a Design` creates and activates a design containing only one empty mesh named `X`.

ShipCAD saves each design independently and reopens the last active design when available.

### Constraints

| Boundary | Rule |
| --- | --- |
| Local library | Designs are local to the same browser and origin in `localStorage`, without accounts or cross-tab merging. Library metadata is separate from the [canonical model JSON](../model/file-format/spec.md). |
| Autosave | ShipCAD saves a new design on creation and saves accepted model changes to the design being edited, including the first accepted edit after a rejected save is discarded. |
| Restore | Remember the active design in the local library. On opening, use the [File format decoder](../model/file-format/spec.md#decoding-and-normalization) to reopen the last active design if its model can be restored, or another restorable design otherwise. If no model can be restored, ShipCAD opens the [seeded model](../editor/body-shaping/spec.md) without saving it. |
| Legacy autosave | When establishing the library, use [File format's legacy conversion](../model/file-format/spec.md#conversion-and-migrations) on the pre-versioning browser autosave. Store a successful conversion in the first design slot. Do not remove the legacy save before the converted design is safely stored. |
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
    Given Design 1 and Design 2 have different geometry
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

  Scenario: Preserve a save with an unsupported format version
    Given the only saved design has a well-formed model document with numeric version 1
    When I open ShipCAD with support for version 0 only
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
