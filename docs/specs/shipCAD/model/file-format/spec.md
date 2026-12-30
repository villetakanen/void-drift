---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-20T15:05:44Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-20T15:10:22Z"
---

# File format

## Context

The same [Model](../spec.md) document serves [Designs](../../designs/spec.md) and [SVG export](../../export/spec.md#file-contract). A format version lets a reader tell which schema applies before interpreting the document's contents.

## Blueprint

Version the file format according to [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html). Store only normal release versions as JSON strings, without prerelease identifiers or build metadata. The format version is independent of the editor release, library envelope version, design label and edit revision. The first canonical format with authored light declares `"version": "1.0.0"`. The document contains all stored model facts and the format version, not derived facts, workspace state or design-library metadata. The [Zod model schema](../../../../../packages/ship-cad/src/lib/model-schema.ts) defines the model payload, and [Model](../spec.md#constraints) defines its validity rules.

Format `1.1.0` extends the ordered `parts` array with the [circle](../circles/spec.md) discriminator. A circle record carries `kind: "circle"`, `id`, `name`, `x`, `y`, `radius`, `colormap` and `appearance` (`"raised"` or `"recessed"`). Apply the Model name default to an omitted circle name, counting explicit circle names before assigning defaults in layer order. Require the centre, radius, colormap and appearance and validate them against Circles.

Format `2.0.0` follows `1.1.0`. It stores all model lengths in flight world units (WU), surface shade adjustments and authored curved-edge relationships. The light object supports optional facet settings.

### Classification

Parse the JSON and check the top-level version before applying any version-specific schema or model validity rules.

| Result | Input |
| --- | --- |
| Supported | Numeric `0` passes legacy validation, or a semantic version has a supported major and its known fields pass the schema and Model validity rules. |
| Unsupported | A well-formed model object declares an unfamiliar major or a finite numeric legacy version other than zero. Keep the document untouched without inspecting its payload. |
| Invalid | Malformed JSON, a non-object root, an absent or malformed version, or a violation of a known field or model rule in a supported format. A separate converter accepts the known unversioned shape. |

Failure to read a design never authorizes its removal. [Designs](../../designs/spec.md#constraints) governs library handling.

### Compatibility within a major

Every reader of a supported major must open every valid newer document of that major, allow edits to known data and preserve unfamiliar values. Validate known fields and accept unfamiliar fields at every depth. Defaults for absent fields preserve the meaning of older designs.

An unfamiliar layer must remain valid through any edit an earlier reader permits, including deletion of known layers. Readers dispatch by `kind`. A record with an unfamiliar non-empty string kind and a globally unique, non-empty string `id` is opaque. Missing or malformed discriminators and identities, identity collisions and malformed known layers are invalid. Validate all known fields and references even when opaque layers are present.

Retain each opaque record as a complete JSON value in the ordered stack. Reserve its identity for the lifetime of the model. Reordering known layers permutes only their occupied slots. Adding or removing a known layer preserves the relative order and identities of surviving entries. [Model](../spec.md#blueprint) defines the editor view.

On save and SVG metadata export, preserve unfamiliar JSON values recursively, including nested objects and array contents and order. Fields follow their surviving owner through edits, object reconstruction and reordering of known collections. Deleting an owner removes its attached data. Newly created items do not inherit another item's fields. Keep the source version on ordinary writes. When an edit uses a feature introduced later, write the higher of the source version and the version that introduced the feature. A fresh design starts at the writer's current format.

### Decoding and normalization

Preserve every stored model fact, including identities, references, order and valid empty meshes. Decode valid coordinates exactly, without rounding, snapping or clamping. Leave derived facts to [Model](../spec.md#blueprint).

- **Light.** Majors 1 and 2 require the top-level object `"light": {"direction": 270, "elevation": 30}` (example in degrees). Both fields are finite JSON numbers in the ranges defined by [Light](../../editor/light/spec.md). Preserve their precision, including direction at overhead elevation. A missing object, missing angle or out-of-range value makes a major 1 or 2 document invalid.
- **Surface shade.** Preserve the signed integer adjustment for each adjusted surface. A design saved without adjustments opens with zero on every surface and retains its original fills.
- **Facet response.** Format 2.0.0 supports optional `response` and `contrast` fields to `light`. The response is `"classic"` or `"balanced"`. Contrast is a numeric percentage from 50 through 200 in increments of 10. An omitted response means Classic and an omitted contrast means 100%. Fresh designs store Balanced at 100%.
- **Names:** Fill only omitted names, in model order. Use the [Model name defaults](../spec.md#constraints) for meshes: the seeded mesh name for the first mesh if unnamed and the default for a new mesh for each later unnamed mesh. For new mesh defaults, count all explicit mesh names and the defaults already assigned. For an unnamed cockpit, look up its saved master ID in the [cockpit catalog](../../../design-system/cockpits/spec.md#manufacturer-cockpits) and use that master's display name. Preserve explicitly saved names unchanged; an explicit name that fails the Model name rule is invalid, not missing.
- **Colormap IDs:** Use the [Color catalog and read default](../../editor/color/spec.md#mesh-colormaps). For meshes default only an omitted ID; an explicit ID must pass the catalog rule.

### Conversion and migrations

Validate input to the legacy conversion against the known unversioned JSON shape and the Model validity rules. Convert valid input to canonical model JSON, preserving its stored facts and applying the same read defaults. [Designs](../../designs/spec.md#constraints) owns when to use this conversion and how to handle read results in the library.

Decode valid version 0 documents with the version 0 schema and model validity rules. Both that decoder and the known unversioned conversion assign the exact default [Light](../../editor/light/spec.md). The legacy 1.0.0 converter records `"1.0.0"` and both angles. The migration script accepts valid numeric version 0 and known unversioned standalone model JSON, including JSON extracted from SVG metadata, and produces the same canonical result.

In a 1.x writer, adding the first circle to a 1.0.0 design raises its version to 1.1.0. Removing the last circle keeps that version. The 1.0.0-to-1.1.0 migration preserves all design data and layer order and creates no circles. The library envelope stays at its own version.

Every future format bump supplies a script that upgrades model JSON from the previous version to the new one. The script works on the JSON itself, including JSON extracted from SVG metadata. See [SVG export](../../export/spec.md#file-contract) for the SVG handoff contract.

## Scenarios

```gherkin
Feature: File format

  Rule: A dedicated migration converts legacy geometry only at import or integration

    Scenario: Convert a supported numeric version 0 or 1.x design
      Given the original model passes its source schema and model rules
      When I migrate it to 2.0.0
      Then every legacy XYZ coordinate, length, radius and placement is multiplied by 0.65 without snapping
      And a mirrored distance of 0.25 becomes a valid 0.1625 WU
      And cockpits and mesh stamps retain their world footprints and pivot registration
      And panel planes, locks, layer order, light, fills and identifiers survive conversion
      And angles and dimensionless ratios keep their values
      And the migrated model passes destination validation before it can replace the design
      And the original remains recoverable

    Scenario: Report an unsafe conversion
      Given a source or destination fails validation, or a source contains unsupported geometry whose units are unknown
      When I request conversion
      Then the migration reports the invalid or unsupported data and preserves the original without replacing it

    Scenario: Reopen and hand off a converted model
      Given I have saved a converted 2.0.0 design
      When I reopen it and download its SVG
      Then all lengths retain their saved WU values
      And the SVG artwork uses WU and the embedded model matches the saved JSON

    Scenario: Integrate the Bug and Corvette drafts
      Given the legacy model JSON embedded in the Bug and Corvette SVG drafts
      When I migrate the drafts and compare each ship with its own pre-conversion artwork at flight scale
      Then the Bug retains its 36 face fills and the Corvette retains its 51 face fills
      And each ship retains its own world extents within serialization precision

  Rule: Readers preserve the stored facts of each supported format

    Scenario: Keep existing fills until the author chooses Balanced
      Given a 2.0.0 design with no saved facet settings, including one converted from legacy geometry
      When I open it
      Then it uses Classic at 100% and retains every original face fill
      When I select Balanced, set contrast to 150%, save and reopen the embedded SVG model
      Then it uses Balanced at 150% and reproduces the exported fills

    Scenario: Edit an existing 2.1.0 draft
      Given a valid 2.1.0 draft with an unfamiliar mesh field and coordinates in WU
      When a 2.0.0 editor renames the mesh, saves and exports the SVG
      Then both documents retain version "2.1.0", the unfamiliar field and the exact coordinates

    Scenario: Round-trip stored model facts
      Given a version `2.0.0` seed-based model with moved nodes, a panel, two placed cockpits and an empty mesh
      When I serialize it to canonical JSON and decode that JSON
      Then the JSON has a top-level version equal to the JSON string `"2.0.0"`
      And the meshes, cockpits, nodes, faces and panels have the same identities where applicable, names and order
      And each cockpit retains its master ID and centre position
      And the nose is still the first node
      And the stored facts yield the same face shade steps, face mirror twins and panel twins without storing those derived facts

    Scenario: Upgrade one existing design by adding a circle
      Given a valid `1.0.0` design with a cockpit above a stamped mesh
      When I use a 1.1.0 writer to add a Recessed circle between those layers and reopen the saved design
      Then the model has version `"1.1.0"` and the circle retains its identity, name, centre, radius, colormap, appearance and place in the layer order
      And the mesh, stamp and cockpit retain their stored facts

    Scenario: Decode a model with missing names
      Given otherwise valid model JSON holds one mesh and a cockpit with a valid catalog master ID, neither with a name
      When I decode it
      Then the mesh is named `Hull` and the cockpit takes the display name of its catalog master
      And their identities, positions and order are unchanged

    Scenario: Decode distinct cockpit masters without substituting either
      Given otherwise valid model JSON holds two cockpit layers with different valid catalog master IDs
      And the first has an explicit saved name different from its master's display name and the second has no name
      When I decode it
      Then both layers retain their original master IDs
      And the first keeps its saved name unchanged and the second takes its own master's display name

    Scenario: Decode a cockpit centre outside the editing range and off the step
      Given valid model JSON holds a cockpit centred at `x = 100.12`, `y = -9.13`
      When I decode it
      Then the cockpit's centre remains at those exact coordinates

    Scenario: Round-trip a height that is off the step
      Given Panel flatness has put the spine at `z = 3.12`
      When I serialize the model and decode the JSON
      Then the spine is at `z = 3.12` and its panels are flat

    Scenario: Decode a split and its lock without snapping
      Given valid model JSON contains an edge-locked node pair with positions off the edit steps
      When I decode it
      Then the same nodes are edge-locked to the same ordered anchors at the same ratio
      And both nodes are at their exact positions along the anchor segments

    Scenario: Round-trip scaled mesh coordinates without snapping
      Given the seeded Hull has been scaled to 105%
      When I serialize the model and decode the JSON
      Then the wing tips are at `x = ±7.35`, `y = 13.65`
      And the nose is at `y = -25.2`

    Scenario Outline: Reject supported-version JSON that fails validation
      Given model JSON at a supported version with <defect>
      When I decode it
      Then it is classified as invalid and yields no model

      Examples:
        | defect                                                           |
        | a cockpit with a legacy ship key instead of a catalog master ID  |
        | a mesh name that is 33 characters long                           |
        | a current-format mesh node with x, y or z outside −64 to +64 WU  |
        | a face that refers to a missing node                             |
        | an edge lock that uses another edge-locked node as an anchor     |

    Scenario: Distinguish a missing legacy light from an incomplete current model
      Given a valid version 0 design with no light and a copy with only its version changed to `"1.0.0"`
      When I decode both models
      Then the version 0 design opens with the exact port-forward-above light
      And the major 1 copy is invalid
      When I supply only direction in the major 1 light object
      Then the copy is still invalid

    Scenario: Distinguish an unsupported version from invalid contents
      Given a well-formed JSON model document with version `"3.0.0"`
      When I decode it with support through major 2
      Then it is classified as unsupported without applying the major 2 schema

    Scenario: Edit a newer minor with an older editor
      Given a valid `"1.2.3"` design adds an unfamiliar array on one mesh and an unfamiliar object on its light
      When a 1.0.0 editor renames that mesh, moves its layer, changes elevation, saves and exports
      Then the saved document and SVG metadata retain version `"1.2.3"` and both unfamiliar values on their original owners
      And the known fields reflect the edits

    Scenario: Reorder known layers around an unfamiliar layer
      Given a valid 1.1.0 stack containing Hull, a circle and a cockpit in that order
      When a reader unfamiliar with circles raises Hull above the cockpit and saves
      Then the stored stack contains the cockpit, the complete original circle record and Hull in that order
      And the version remains 1.1.0

    Scenario: Convert known unversioned model JSON
      Given valid JSON in the known unversioned shape with an unnamed first mesh
      When I run the legacy 1.0.0 converter
      Then the result has version `"1.0.0"` and the decoded mesh is named `Hull`
      And the stored identities, positions and order are unchanged

    Scenario: Upgrade model JSON from an earlier SVG handoff
      Given a format bump and model JSON extracted from an SVG made with the previous version
      When I run that bump's migration script on the extracted JSON
      Then the result is valid canonical model JSON at the new version

  Rule: Saved boundaries preserve their editing relationships

    Scenario: Reopen a curved shoulder
      Given a mirrored bow with a smooth shoulder guided by the wing
      When I save and reopen the design
      Then it retains the curved edge, smooth endpoint, guide relationship and proportional reach
      And moving the wing reshapes the reopened bow and its mirror
      And the SVG model metadata retains the same authored relationship

    Scenario: Round-trip straight faces
      Given an existing design with only straight edges
      When I reopen and save it without changing its geometry
      Then its boundaries remain straight and all stored model facts survive
```
