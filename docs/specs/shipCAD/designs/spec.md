---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-19T15:45:43Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-19T15:47:09Z"
---

# Designs

## Context

A [ShipCAD](../spec.md) workspace can hold several designs. Each keeps its own model, so work on one can continue without replacing another.

## Blueprint

The [Designs sheet](../workbench/side-sheets/spec.md) lists designs in creation order as `Design 1`, `Design 2`, and so on. It marks the active design.

Selecting a design makes its [model](../model/spec.md) active in the [editor](../editor/spec.md#changing-designs), [previews](../previews/spec.md), and [SVG export](../export/spec.md). `Add a Design` creates and activates a design containing only one empty mesh named `X`.

ShipCAD saves each design independently and reopens the last active design when available.

### Library migration

ShipCAD stores designs under `void-drift.ship-cad.designs.preserved`. Earlier editors may delete documents they cannot decode when saving a peer design. The protected key isolates these designs from writes by those earlier editors.

When the protected key is absent, use the first existing source in this order:

1. The previous semantic-version library at `void-drift.ship-cad.designs.semver`.
2. The numeric library at `void-drift.ship-cad.designs`.
3. The earlier single-design autosave, mapped to the first design slot.

Copy the complete library in one destination write. Preserve design IDs, creation order, active selection when restorable, and every model string verbatim except for successful legacy conversions under [File format](../model/file-format/spec.md#conversion-and-migrations). Keep all sources read-only. An empty source library produces an empty destination with a null active ID. Its presence records completed migration across reloads.

Use an existing destination exclusively. If reading a required key fails, a selected library envelope cannot be decoded, or the complete migration write fails, report the storage failure and block all destination writes for the session. Creating, editing and switching designs can continue in memory. Retry on reopening, starting with the protected key.

### Constraints

| Boundary | Rule |
| --- | --- |
| Local library | Designs are local to the same browser and origin in `localStorage`, without accounts or cross-tab merging. The version 1 library envelope holds each model as an opaque JSON string. Its version is independent of the [canonical model JSON](../model/file-format/spec.md). |
| Autosave | ShipCAD saves a new design on creation and saves accepted model changes to the design being edited. |
| Restore | Remember the active design in the local library. On opening, use the [File format decoder](../model/file-format/spec.md#decoding-and-normalization) to reopen the last active design if its model can be restored, or another restorable design otherwise. If no model can be restored, ShipCAD opens the [seeded model](../editor/body-shaping/spec.md) without saving it. |
| Unrestorable design | Keep its ID and original model string verbatim on open, selection, peer edits and subsequent saves. Warn the designer when a saved model is invalid, unreadable or uses an unsupported format, identifying the reason when known. Reserve its ID even if every design is unrestorable. Save an accepted edit to the fallback seed under a fresh ID. |
| Partially understood design | Open a compatible 2.x model containing independent unknown layers according to [File format](../model/file-format/spec.md). Warn that some artwork cannot be displayed. Save edits to understood content in the same design while preserving its opaque content. |
| Storage failure | If storage fails, allow editing and tell the designer their changes are not being saved. Keep accepted edits that fail to autosave in memory for their design so switching away and back within the page session does not lose them. Edits kept only in memory do not survive a reload. |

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

  Scenario Outline: Open a saved legacy design for world-unit editing
    Given <library> holds a supported legacy model whose original string is recoverable only from that library
    When I open its design in ShipCAD
    Then the editor uses the validated world-unit conversion under the same design ID
    When I edit that design, save a peer design and reload
    Then the edited design reopens with its saved world-unit dimensions without a second conversion
    And the original legacy model string is still recoverable

    Examples:
      | library |
      | the previous semantic-version library with no protected library present |
      | the protected library |

  Scenario: Preserve legacy geometry whose units are unknown
    Given a saved 1.x design contains a layer whose geometry ShipCAD cannot convert
    When I select that design
    Then ShipCAD warns me that the geometry cannot be converted and the design cannot be edited
    When I edit a restorable peer and reload
    Then the peer retains its edit and the legacy design retains its ID and exact model string

  Scenario: Reopen a completed empty library before editing
    Given ShipCAD copied an empty previous library and the numeric library contains a design
    When I reload before accepting an edit
    Then the destination still contains an empty designs array and a null active ID
    And ShipCAD opens the unsaved seed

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
    Given the only saved design has a well-formed model document with version `"3.0.0"`
    When I open ShipCAD in the world-unit editor
    Then the seeded model opens and ShipCAD reports that the saved model's format version is unsupported, not that the save is corrupt
    When I make an accepted edit to the seeded model
    Then the original saved document is still in storage unchanged

  Scenario: Preserve an invalid design through peer edits
    Given Design 1 contains malformed model JSON and Design 2 can open
    When I open ShipCAD, edit Design 2 and reload
    Then Design 2 reopens with my changes
    And ShipCAD warns about Design 1 and retains its ID and exact model string

  Scenario: Save the edited seed beside the only invalid design
    Given Design 1 is the only saved design and contains malformed model JSON
    When I open ShipCAD, edit the seed and reload
    Then Design 2 opens with my edit
    And Design 1 retains its ID and original model string

  Scenario: Recover an older editor's copy independently
    Given ShipCAD copied the semantic-version library containing a 2.x design with an unknown independent layer
    When an older editor deletes that design from the previous library
    Then reopening ShipCAD still opens the protected copy and warns about incomplete artwork
    When I edit a known layer and reload
    Then the same design contains the edit and the opaque layer

  Scenario Outline: Keep editing when storage fails on opening
    Given <storage failure> and no other model can be restored
    When I open ShipCAD and edit the seed
    Then the edited seed stays available in memory and ShipCAD warns me that it cannot save
    And every existing storage value remains unchanged

    Examples:
      | storage failure |
      | the browser refuses to read the protected key |
      | the protected library contains malformed JSON |
      | the previous library has an unknown envelope version and the protected key is absent |
      | the browser rejects the complete migration write for a library of invalid designs |

  Scenario: Keep editing when a save fails
    Given the browser refuses to write the saved model
    When I make a valid model edit
    Then the live model changes and ShipCAD tells me my changes are not being saved
    When I switch to another design and return without reloading the page
    Then the edited model is still live
```
