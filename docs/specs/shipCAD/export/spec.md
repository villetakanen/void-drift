---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-03T05:09:09Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-02T12:33:41Z"
---

# SVG export

## Context

SVG export hands off the whole [ShipCAD](../spec.md) draft. It belongs outside the layer tools so designers can find it without switching modes. One SVG pairs viewable artwork with complete model metadata because the artwork cannot express facts such as which faces share a node.

## Blueprint

ShipCAD shows one text button labelled **Download SVG** in the [Page header](../../design-system/page-header/spec.md) action region, immediately before and outside the navigation links. There is no export button in the Layers pane. The header button is visible and enabled on opening and across tools, regardless of the active layer, selection or whether Tool options is collapsed.

Clicking the button or activating it with Enter or Space starts one browser download named `ship.svg`. ShipCAD opens no dialog and leaves the active tool, active editing layer, selection and Tool options panel state unchanged.

### File contract

The self-contained SVG master shows the whole draft bow-up in a standalone SVG viewer, following [model draw order](../model/spec.md#constraints) and the [mesh-stamp drawing rules](../model/mesh-stamps/spec.md#blueprint). The artwork and metadata both come from the same live draft at activation, even if autosave fails; export does not depend on browser storage.

Mesh artwork carries resolved fills from each mesh's current [colormap](../model/spec.md#mesh-colormaps) in the catalog's authored format, without color-space conversion. SVG grouping and attributes outside model metadata need not encode colormap IDs.

The root `<svg>` has exactly one direct SVG `<metadata>` child with `id="shipcad-model"`. Its XML-decoded text parses directly as JSON to the complete, unversioned canonical [saved model](../model/spec.md#architecture) of that same draft, including every mesh's colormap ID, with no wrapper or loss.

## Scenarios

```gherkin
Feature: SVG export

  Scenario: Find export on opening
    Given I have just opened ShipCAD on Select Node with nothing selected
    When I look at the page header
    Then Download SVG is enabled immediately before the navigation links

  Scenario: Export all layers after an unsaved edit
    Given I moved a cockpit but the browser refused to save
    And Select Surface is active on Hull with a face selected and Tool options collapsed
    When I tab to Download SVG and press Space
    Then the browser starts one download named `ship.svg` without a ShipCAD dialog
    And the SVG shows both Hull and the cockpit at its new position, which the model metadata also records
    And Select Surface stays active on Hull, the same face stays selected and Tool options stays collapsed

  Scenario: Download the fills and colormap IDs of the live draft
    Given I changed a hull from Ship to Weapon in Color and the browser refused to save
    And an empty mesh uses Equipment
    When I click Download SVG
    Then the hull geometry carries resolved Weapon fills
    And the canonical metadata records `weapon` for the hull and `equipment` for the empty mesh

  Scenario: Preserve authored fill formats in one SVG
    Given a Ship hull and an ADVmk.2 armor mesh both have faces
    When I click Download SVG
    Then the hull faces carry resolved `lch(...)` fills and the armor faces carry resolved `oklch(...)` fills
    And the canonical metadata records `ship` for the hull and `adv-mk2` for the armor mesh

  Scenario: Preserve invisible facts and XML-sensitive text
    Given a valid draft contains an empty mesh, a stamp that projects onto no face, the name `A & <B> ]]> 🚀` and an opaque ID containing U+0001
    When I click Download SVG
    Then the file parses as SVG and its decoded model equals the canonical saved model of the draft
```
