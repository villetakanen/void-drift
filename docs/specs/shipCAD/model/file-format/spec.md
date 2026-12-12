---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-12T17:02:01Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-12T17:26:33Z"
---

# File format

## Context

The same [Model](../spec.md) document serves [Designs](../../designs/spec.md) and [SVG export](../../export/spec.md#file-contract). A format version lets a reader tell which schema applies before interpreting the document's contents.

## Blueprint

The first canonical format with authored light declares `"version": "1.0.0"`. A format version has three dot-separated unsigned decimal integers, MAJOR.MINOR.PATCH, with no leading zeroes except zero itself. The version identifies the file format, not a design label or an edit revision. The document contains all stored model facts and the format version, not derived facts, workspace state or design-library metadata. The [Zod model schema](../../../../../packages/ship-cad/src/lib/model-schema.ts) defines the model payload, and [Model](../spec.md#constraints) defines its validity rules.

### Classification

Parse the JSON and check the top-level version before applying any version-specific schema or model validity rules.

| Result | Input |
| --- | --- |
| Supported | Numeric `0` passes legacy validation, or a semantic version has a supported major and its known fields pass the schema and Model validity rules. |
| Unsupported | A well-formed model object declares an unfamiliar major or a finite numeric legacy version other than zero. Keep the document untouched without inspecting its payload. |
| Invalid | Malformed JSON, a non-object root, an absent or malformed version, or a violation of a known field or model rule in a supported format. A separate converter accepts the known unversioned shape. |

### Compatibility within a major

A MINOR release may add optional fields. It defines defaults for their absence that preserve the meaning of older designs. Every compliant earlier reader of the same major must accept every valid newer document, safely edit known data and preserve unfamiliar values. Expanding an enum, catalog or discriminator, or relaxing a range to allow values an earlier reader rejects, requires a new MAJOR. An optional field that constrains edits an earlier reader permits also requires a new MAJOR. A PATCH release preserves the meaning and validity of every document and introduces no new reader or writer compatibility requirements. Removing or renaming fields, requiring previously optional data, or changing the meaning or constraints of existing data incompatibly requires a new MAJOR. Every same-major reader validates the fields it understands and accepts unfamiliar fields at every depth.

On save and SVG metadata export, preserve unfamiliar JSON values recursively, including nested objects and array contents and order. Fields follow their surviving owner through edits, object reconstruction and reordering of known collections. Deleting an owner removes its attached data. Newly created items do not inherit another item's fields. Keep the source version on ordinary writes. When an edit uses a feature introduced later, write the higher of the source version and the version that introduced the feature, comparing components numerically. A fresh design starts at the writer's current format.

### Decoding and normalization

Preserve every stored model fact, including identities, references, order and valid empty meshes. Decode valid coordinates exactly, without rounding, snapping or clamping. Leave derived facts to [Model](../spec.md#blueprint).

- **Light.** Major 1 requires the top-level object `"light": {"direction": 270, "elevation": 30}` (example in degrees). Both fields are finite JSON numbers in the ranges defined by [Light](../../editor/light/spec.md). Preserve their precision, including direction at overhead elevation. A missing object, missing angle or out-of-range value makes a major 1 document invalid.
- **Names:** Fill only omitted names, in model order. Use the [Model name defaults](../spec.md#constraints) for meshes: the seeded mesh name for the first mesh if unnamed and the default for a new mesh for each later unnamed mesh. For new mesh defaults, count all explicit mesh names and the defaults already assigned. For an unnamed cockpit, look up its saved master ID in the [cockpit catalog](../../../design-system/cockpits/spec.md#manufacturer-cockpits) and use that master's display name. Preserve explicitly saved names unchanged; an explicit name that fails the Model name rule is invalid, not missing.
- **Colormap IDs:** Use the [Color catalog and read default](../../editor/color/spec.md#mesh-colormaps). Default only an omitted ID; an explicit ID must pass the catalog rule.

### Conversion and migrations

Validate input to the legacy conversion against the known unversioned JSON shape and the Model validity rules. Convert valid input to canonical model JSON, preserving its stored facts and applying the same read defaults. [Designs](../../designs/spec.md#constraints) owns when to use this conversion and how to handle read results in the library.

Decode valid version 0 documents with the version 0 schema and model validity rules. Both that decoder and the known unversioned conversion assign the exact default [Light](../../editor/light/spec.md). The next canonical write records `"1.0.0"` and both angles. The migration script accepts valid numeric version 0 and known unversioned standalone model JSON, including JSON extracted from SVG metadata, and produces the same canonical result.

Every future format bump supplies a script that upgrades model JSON from the previous version to the new one. The script works on the JSON itself, including JSON extracted from SVG metadata. See [SVG export](../../export/spec.md#file-contract) for the SVG handoff contract.

## Scenarios

```gherkin
Feature: File format

  Scenario: Round-trip stored model facts
    Given a seed-based model with moved nodes, a panel, two placed cockpits and an empty mesh
    When I serialize it to canonical JSON and decode that JSON
    Then the JSON has a top-level version equal to the JSON string `"1.0.0"`
    And the meshes, cockpits, nodes, faces and panels have the same identities where applicable, names and order
    And each cockpit retains its master ID and centre position
    And the nose is still the first node
    And the stored facts yield the same face shade steps, face mirror twins and panel twins without storing those derived facts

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
    Given a well-formed JSON model document with version `"2.0.0"`
    When I decode it with support for major 1 only
    Then it is classified as unsupported without applying the major 1 schema

  Scenario: Edit a newer minor with an older editor
    Given a valid `"1.2.3"` design adds an unfamiliar array on one mesh and an unfamiliar object on its light
    When a 1.0.0 editor renames that mesh, moves its layer, changes elevation, saves and exports
    Then the saved document and SVG metadata retain version `"1.2.3"` and both unfamiliar values on their original owners
    And the known fields reflect the edits

  Scenario: Convert known unversioned model JSON
    Given valid JSON in the known unversioned shape with an unnamed first mesh
    When I convert it to canonical model JSON
    Then the result has version `"1.0.0"` and the decoded mesh is named `Hull`
    And the stored identities, positions and order are unchanged

  Scenario: Upgrade model JSON from an earlier SVG handoff
    Given a format bump and model JSON extracted from an SVG made with the previous version
    When I run that bump's migration script on the extracted JSON
    Then the result is valid canonical model JSON at the new version
```
