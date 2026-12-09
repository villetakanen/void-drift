---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-09T06:33:56Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-09T06:37:00Z"
---

# File format

## Context

The same [Model](../spec.md) document serves [Designs](../../designs/spec.md) and [SVG export](../../export/spec.md#file-contract). A format version lets a reader tell which schema applies before interpreting the document's contents.

## Blueprint

Canonical model JSON requires the top-level field `"version": 0`, with `0` a JSON number. The version identifies the file format, not a design label or an edit revision. The document contains all stored model facts and the format version, not derived facts, workspace state or design-library metadata. The [Zod model schema](../../../../../packages/ship-cad/src/lib/model-schema.ts) defines the model payload, and [Model](../spec.md#constraints) defines its validity rules.

### Classification

Parse the JSON and check the top-level version before applying any version-specific schema or model validity rules.

| Result | Input |
| --- | --- |
| Supported | The document declares a supported numeric version and passes that version's schema and the model validity rules. Return the decoded model. |
| Unsupported | A well-formed JSON model document declares a numeric version the decoder does not support. Do not judge its contents by the supported version's schema or model validity rules. |
| Invalid | The JSON is malformed, the top-level version is missing or not numeric, or a supported-version document fails its schema or the model validity rules. The known unversioned shape has a separate conversion path; it is not valid canonical JSON. |

### Decoding and normalization

Preserve every stored model fact, including identities, references, order and valid empty meshes. Decode valid coordinates exactly, without rounding, snapping or clamping. Leave derived facts to [Model](../spec.md#blueprint).

- **Names:** Fill only omitted names, in model order. Use the [Model name defaults](../spec.md#constraints) for meshes: the seeded mesh name for the first mesh if unnamed and the default for a new mesh for each later unnamed mesh. For new mesh defaults, count all explicit mesh names and the defaults already assigned. For an unnamed cockpit, look up its saved master ID in the [cockpit catalog](../../../design-system/cockpits/spec.md#manufacturer-cockpits) and use that master's display name. Preserve explicitly saved names unchanged; an explicit name that fails the Model name rule is invalid, not missing.
- **Colormap IDs:** Use the [Color catalog and read default](../../editor/color/spec.md#mesh-colormaps). Default only an omitted ID; an explicit ID must pass the catalog rule.

### Conversion and migrations

Validate input to the legacy conversion against the known unversioned JSON shape and the Model validity rules. Convert valid input to canonical model JSON, preserving its stored facts and applying the same read defaults. [Designs](../../designs/spec.md#constraints) owns when to use this conversion and how to handle read results in the library.

Every future format bump supplies a script that upgrades model JSON from the previous version to the new one. The script works on the JSON itself, including JSON extracted from SVG metadata. See [SVG export](../../export/spec.md#file-contract) for the SVG handoff contract.

## Scenarios

```gherkin
Feature: File format

  Scenario: Round-trip stored model facts
    Given a seed-based model with moved nodes, a panel, two placed cockpits and an empty mesh
    When I serialize it to canonical JSON and decode that JSON
    Then the JSON has a top-level version equal to the JSON number 0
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

  Scenario: Distinguish an unsupported version from invalid contents
    Given a well-formed JSON model document with numeric version 1
    When I decode it with support for version 0 only
    Then it is classified as unsupported without applying the version 0 schema

  Scenario: Convert known unversioned model JSON
    Given valid JSON in the known unversioned shape with an unnamed first mesh
    When I convert it to canonical model JSON
    Then the result has numeric version 0 and the decoded mesh is named `Hull`
    And the stored identities, positions and order are unchanged

  Scenario: Upgrade model JSON from an earlier SVG handoff
    Given a format bump and model JSON extracted from an SVG made with the previous version
    When I run that bump's migration script on the extracted JSON
    Then the result is valid canonical model JSON at the new version
```
