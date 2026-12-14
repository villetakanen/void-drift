---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-13T06:46:18Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-13T07:16:39Z"
---

# SVG export

## Context

SVG export hands off the whole live model in [ShipCAD](../spec.md). It belongs outside the layer tools so designers can find it without switching modes. One SVG pairs viewable artwork with complete model metadata because the artwork cannot express facts such as which faces share a node. For the next step, see the [ShipCAD model integration guide](../../../ShipCAD-model-integration-guide.md).

## Blueprint

ShipCAD shows one text button labelled **Download SVG** in the [Page header](../../design-system/page-header/spec.md) action region, immediately before and outside the navigation links. There is no export button in the Layers pane. The header button is visible and enabled on opening and across tools, regardless of the active layer, selection or whether Options is collapsed.

Clicking the button or activating it with Enter or Space starts one browser download named `ship.svg`. ShipCAD opens no dialog and leaves the active tool, active editing layer, selection and Options sheet state unchanged.

### File contract

The self-contained SVG master shows all recognised live artwork bow-up in a standalone SVG viewer, following [model draw order](../model/spec.md#constraints) and the [mesh-stamp drawing rules](../model/mesh-stamps/spec.md#blueprint). The artwork and metadata both come from the active design's live model at activation, even if autosave fails; export does not depend on browser storage.

Mesh artwork carries the exact authored CSS values of the [colormap's mapped shade tokens](../editor/color/spec.md#mesh-colormaps) as literal `fill` values, without color-space conversion. Mesh fills use no `var(...)` references and require no stylesheet. SVG grouping and attributes outside model metadata need not encode colormap IDs.

Export each [circle](../model/circles/spec.md) as an SVG `<circle>` at its authored centre and radius in layer order. Its fill references an embedded `<linearGradient>` with the prescribed endpoints and literal colormap stop colors. Include the whole disc in the artwork bounds even when it extends beyond every mesh.

When the live document contains opaque layers, warn the designer at download that the SVG artwork is incomplete and its metadata preserves every layer. Draw and bound only recognised artwork.

The root `<svg>` has exactly one direct SVG `<metadata>` child with `id="shipcad-model"`. Its XML-decoded text parses directly as JSON to the complete [canonical model JSON](../model/file-format/spec.md), including its model-format version, light and every mesh's colormap ID, with no wrapper, design-library metadata or loss. The SVG is a handoff artifact, not a ShipCAD import format.

## Scenarios

```gherkin
Feature: SVG export

  Scenario: Find export on opening
    Given I have just opened ShipCAD on Select Node with nothing selected
    When I look at the page header
    Then Download SVG is enabled immediately before the navigation links

  Scenario: Export all layers after an unsaved edit
    Given I moved a cockpit but the browser refused to save
    And Select Surface is active on Hull with a face selected and Options collapsed
    When I tab to Download SVG and press Space
    Then the browser starts one download named `ship.svg` without a ShipCAD dialog
    And the SVG shows both Hull and the cockpit at its new position, which the model metadata also records
    And Select Surface stays active on Hull, the same face stays selected and Options stays collapsed

  Scenario: Download the fills and colormap IDs of the live model
    Given I changed a hull from Ship to Weapon in Color and the browser refused to save
    And an empty mesh uses Equipment
    When I click Download SVG
    Then the hull geometry carries resolved Weapon fills
    And the canonical metadata records `weapon` for the hull and `equipment` for the empty mesh

  Scenario: Preserve authored fill formats in one SVG
    Given a Ship hull and an ADVmk.2 armor mesh both have faces
    When I click Download SVG
    Then the hull faces carry literal `lch(...)` fills and the armor faces carry literal `oklch(...)` fills, each matching its mapped token's authored value
    And both meshes show their fills in a standalone SVG viewer without the Design System stylesheet
    And the canonical metadata records `ship` for the hull and `adv-mk2` for the armor mesh

  Scenario: Preserve invisible facts and XML-sensitive text
    Given a valid draft contains an empty mesh, a stamp that projects onto no face, the name `A & <B> ]]> 🚀` and an opaque ID containing U+0001
    When I click Download SVG
    Then the file parses as SVG and its decoded model equals the canonical saved model of the active design
    And the embedded model's format version matches the saved model's semantic version string

  Scenario: Export without changing the model
    Given a model with a panel and a placed cockpit
    When I activate Download SVG
    Then the live model has the same meshes, cockpits, nodes, faces and panels as before
```
