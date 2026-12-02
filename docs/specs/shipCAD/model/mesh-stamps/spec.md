---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T10:22:12Z"
verified: []
---

# Mesh stamps

## Context

Ship designers use prepared artwork, such as a ship number in a specific typeface, to mark the hull. A flat overlay makes the marking look separate from the hull where its planes change angle. A mesh stamp makes the image read as part of those surfaces.

## Blueprint

The editor imports artwork from a local PNG or SVG file onto the [active mesh](../../editor/spec.md#active-editing-layer). The designer uses editor controls to position, rotate, resize or remove the stamp without changing the mesh geometry. The editor does not automatically mirror the stamp.

The stamp draws over its host's covered faces, not beyond them, and follows the host's layer order. It is not a peer layer or a placed production cockpit; cockpits retain their [fixed production size and orientation](../../../design-system/cockpits/spec.md#constraints) and do not conform to mesh faces.

On the bow-up stage, a face-on facet shows the stamp at the designer's position, rotation and size with no added distortion. On a tilted facet, the stamp follows the surface plane and appears foreshortened in the direction of the slope. When one stamp covers several facets, each covered portion follows its own facet's angle rather than sharing a single flat overlay. Surface angle, not the facet's shade, determines this effect. The artwork stays joined across a simple shared ridge and across coplanar shared edges. It need not stay continuous along every edge of a complex curved loop. A stamp does not paint a surface component disconnected from its anchor.

When face geometry changes, the stamp keeps its centre at the same CAD `x`, `y` on the host mesh. ShipCAD recalculates alignment against the current surfaces. [View](../../editor/view/spec.md) pans and magnifies the stamped mesh as a whole; it does not change the stamp's placement, rotation, size or surface alignment.

[Flight previews](../../previews/spec.md) and the [standalone SVG master](../../spec.md#constraints) draw stamps in [model order](../spec.md#constraints) at their conformed alignment. The SVG master carries the rendered artwork, not editable stamp data.

## Scenarios

```gherkin
Feature: Mesh stamps

  Scenario: Place lettering on a face-on facet
    Given the active mesh has a face-on facet to port and its mirror twin to starboard
    When I import a local PNG or SVG of the numeral 2 and use the editor controls to place, rotate and resize it within the port facet
    Then the numeral appears at the chosen position, rotation and size without additional distortion
    And no copy appears on the starboard facet
    When I pan and zoom the stage
    Then the numeral moves and scales with the facet without changing its placement on it

  Scenario: Span a flat deck and a sloping facet
    Given a hull mesh has a face-on deck facet beside a facet that slopes down toward starboard
    When I place a single marking across both facets
    Then the deck portion keeps its authored shape
    And the sloping portion appears shorter from port to starboard as if painted on that facet
    And the two portions meet without a break along the shared ridge
    When I flatten the sloping facet into the deck plane
    Then the marking retains its CAD x and y centre
    And the sloping portion loses its foreshortening without a break along the now-coplanar edge

  Scenario: Restore and remove imported artwork
    Given a stamped mesh has autosaved and the original local artwork file is no longer available
    When I reopen ShipCAD in the same browser
    Then the stamp appears on its host at its saved position, rotation and size
    When I remove the stamp with the editor controls
    Then the marking disappears without changing the host's faces

  Scenario: Keep a marking with its host layer
    Given a stamp on Hull reaches beyond Hull's edge and a cockpit layer overlaps the stamped area
    When I raise the cockpit above Hull
    Then the cockpit covers the overlapped part of the stamp as it covers Hull
    And the stamp does not appear beyond Hull's edge
    And the flight previews and standalone SVG master show the same overlap and clipping
```
