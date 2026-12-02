---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T08:43:13Z"
verified: []
---

# Mesh stamps

## Context

Ship designers use prepared artwork, such as a ship number in a specific typeface, to mark the hull. A flat overlay makes the marking look separate from the hull where its planes change angle. A mesh stamp makes the image read as part of those surfaces.

## Blueprint

A mesh stamp uses PNG or SVG artwork on one host [mesh](../spec.md). The designer places, rotates and resizes the stamp on that mesh without changing its geometry. The stamp draws over its host's covered faces, not beyond them, and follows the host's layer order. It is not a peer layer or a placed production cockpit; cockpits retain their [fixed production size and orientation](../../../design-system/cockpits/spec.md#constraints) and do not conform to mesh faces.

On the bow-up stage, a face-on facet shows the stamp at the designer's position, rotation and size with no added distortion. On a tilted facet, the stamp follows the surface plane and appears foreshortened in the direction of the slope. When one stamp covers several facets, each covered portion follows its own facet's angle rather than sharing a single flat overlay. Surface angle, not the facet's shade, determines this effect.

[View](../../editor/view/spec.md) pans and magnifies the stamped mesh as a whole; it does not change the stamp's placement, rotation, size or surface alignment. [Previews](../../previews/spec.md) show the conformed artwork with its mesh at their flight zooms. The [self-contained SVG master](../../spec.md#constraints) includes that artwork as rendered, not as editable stamp data.

## Scenarios

```gherkin
Feature: Mesh stamps

  Scenario: Place lettering on a face-on facet
    Given I have a PNG or SVG of the numeral 2 and a face-on facet large enough to hold it
    When I place the artwork on the facet, move it toward the bow, rotate it and enlarge it
    Then the numeral appears at the chosen position, rotation and size without additional distortion
    When I pan and zoom the stage
    Then the numeral moves and scales with the facet without changing its placement on it

  Scenario: Span a flat deck and a sloping facet
    Given a hull mesh has a face-on deck facet beside a facet that slopes down toward starboard
    When I place a single marking across both facets
    Then the deck portion keeps its authored shape
    And the sloping portion appears shorter from port to starboard as if painted on that facet

  Scenario: Keep a marking with its host layer
    Given a stamp on Hull reaches beyond Hull's edge and a cockpit layer overlaps the stamped area
    When I raise the cockpit above Hull
    Then the cockpit covers the overlapped part of the stamp as it covers Hull
    And the stamp does not appear beyond Hull's edge
```
