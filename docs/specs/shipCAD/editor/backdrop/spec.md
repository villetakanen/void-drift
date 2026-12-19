---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-19T15:44:33Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-19T15:47:09Z"
---

# Stage

## Context

Designers use the grid to measure a ship, a schematic or uploaded sketch to trace its shape, and the Practice sky to judge it in flight colours. Designers compare a module with its occupied Hangar slot to see how far its artwork extends beyond the mount. Placing a guide over the hull keeps it visible while working on an opaque surface.

## Blueprint

The [editor](../spec.md) provides a dedicated Stage sheet in the [workbench dock](../../workbench/side-sheets/spec.md). Its controls are available with every tool.

| Section | Control | New workspace |
| --- | --- | --- |
| Guides | Guides positions the existing centreline at `x = 0` and horizontal datum at `y = 0`. | Under |
| Guides | Grid positions the [view-dependent measurement grid](../view/spec.md). | Under |
| Guides | Slot switches the occupied Hangar slot footprint on or off independently. | Off |
| Reference | Reference positions the selected source. | Off |
| Reference | Source selects one fleet schematic or one uploaded image. | Wasp |
| Reference | Reference zoom scales the source around the CAD origin from 5% to 400%, inclusive. | 100% |

Guides, Grid and Reference each take **Off**, **Under** or **Over** independently. Off hides the layer. The stage draws the Under layers, the ship drawing, then the Over layers. On either side of the drawing, the order from bottom to top is Reference, Grid, Guides. With Slot on, the stage draws the slot’s translucent occupied fill immediately below the artwork and its outline immediately above the artwork, between the Under and Over layers. Interaction marks, including hover and selection, stay above every layer.

Slot places the mount at the CAD origin with the bow up. Its dimensions in CAD units equal the production Hangar [`SLOT_STYLE` dimensions](../../../../../packages/mode-a/src/lib/build-renderer.ts) divided by `referenceScale` and converted from production design units to WU. Stage pan and zoom move and scale the footprint with the artwork. Reference zoom affects only the selected reference source. Slot shows only the fill and outline, omitting the number, symbol, brackets and links. Artwork remains visible beyond the outline. The footprint is excluded from Fit to model, flight previews, saved designs and SVG exports.

Practice sky has its own switch, initially off. When enabled, the [Practice flight sky](../../../game/render/flight-sky/spec.md) fills the stage behind every layer at a stationary camera pose. The stage surface shows while the sky is unavailable.

### Reference sources

Stage traces the Mode A [Wasp](../../../../../packages/mode-a/src/lib/wasp.ts) and [Scout](../../../../../packages/mode-a/src/lib/scout.ts) masters and the current post-0.8 Core [Fighter Mk.2](../../../../../packages/core/src/ships/fighter-mk2.ts) master, including its [visor outline](../../../../../packages/core/src/ships/aegis-visor.ts). Each schematic shows a dashed silhouette and selected interior lines. At 100%, it preserves the master's bow position, beam and origin at its production world scale. When traced master geometry changes, the schematic updates automatically or branch verification fails and names the stale preset.

Fighter Mk.2 keeps its lime dashed silhouette and detail lines, including the visor, above two distinguishable translucent fills: one for gunmetal (`weapon`) and one for Advance (`adv-mk2`). Match the visible mesh regions in the current Core CAD master's paint order: Advance covers gunmetal where they overlap, without the hidden gunmetal tint showing through. Use one flat tint per material, not the flight palette or facet shading. The same stale-preset rule applies to changes in the master's material assignments or paint order that affect the fills. Wasp and Scout remain line-only. The fills are exclusive to the Stage reference and do not affect flight previews or in-game rendering.

An uploaded image retains its aspect ratio, shows at reduced opacity and shares the drawing's view transform, including after a stage resize. Reference zoom changes only the reference.

- A raster sketch is centred on the CAD origin and uses one source pixel per CAD unit at 100%. Generic SVG artwork is also centred on the CAD origin.
- A [ShipCAD SVG master](../../export/spec.md#file-contract) whose artwork uses original CAD coordinates keeps those coordinates at 100%: the root `viewBox` gives the image's top-left position and dimensions. For a world-unit master, use those four values directly. For a recognised legacy master, multiply all four by 0.65 to register the image in WU. The stage does not centre the export's bounds. This registration does not cover exports whose artwork the [exporter](../../../../../packages/ship-cad/src/lib/svg-master.ts) rebases or rescales.

Choosing a source while Reference is Off sets it to Under. Otherwise a source change keeps its position. The native **Choose image** file input accepts one PNG, JPEG, WebP or SVG. A successful upload becomes the active source and replaces any retained image. Choosing a source while an upload decodes supersedes the pending upload. An unsupported, invalid or unreadable file preserves the current source, previous upload and all settings. Show a short error below the file input and announce it to assistive technology. The next successful upload clears the error.

The editor releases each upload’s object URL exactly once when it discards the upload, replaces the retained image or closes.

### Constraints

- Stage settings, the uploaded image and its placement last for the page session. Closing the sheet or switching tools preserves them. Reloading restores the new-workspace settings, including when ShipCAD restores a design.
- All layers pass stage input through. Operating the keyboard-accessible controls preserves the model, active tool, selection and hit-testing. The [flight previews](../../previews/spec.md) retain their own framing and sky.
- Uploaded artwork stays in the browser and outside the model and [SVG master](../../export/spec.md). The browser displays SVG uploads as inert images: no scripts run and no external resources load from them. The editor does not import editable geometry or restore a model from SVG metadata. The stage reuses the prepared Practice sky and decoded image, and the browser scales and blends them under the [render model](../../../game/render/spec.md).

## Scenarios

```gherkin
Feature: Stage

  Scenario: Place Grid and Guides independently
    Given an opaque hull crosses the centreline and Grid and Guides are Under
    When I set Grid to Over
    Then grid lines cross the hull and the hull covers the guides
    When I set Grid to Under and Guides to Over
    Then the guides cross the hull and the hull covers the grid
    When I click a selectable node on the centreline with Select Node active
    Then the node is selected and its selection mark shows above the centreline

  Scenario: Inspect a module that extends beyond its slot
    Given an opaque module extends past the slot boundary and Guides are Over
    When I switch Slot on
    Then the module covers the slot fill and its overhang remains visible
    And the slot outline crosses the module beneath the guides
    When I click a selectable node on the outline with Select Node active
    Then the node is selected and its selection mark shows above the outline

  Scenario: Trace above an opaque hull
    Given Reference is Off, Grid is Under and Guides is Over
    When I select Scout and set Reference to Over
    Then the grid shows behind the hull and the Scout schematic shows across it
    And the centrelines cross the schematic beneath the interaction marks

  Scenario: Trace the Fighter Mk.2 material boundary
    Given Reference is Over an opaque hull
    When I select Fighter Mk.2 as the source
    Then the hull remains visible through two distinct tints beneath the lime silhouette and detail lines
    And where the Core master's Advance mesh covers gunmetal, only the Advance tint shows
    When I switch the source to Wasp
    Then the reference shows only the Wasp tracing lines

  Scenario: Size an uploaded sketch
    Given Reference is Off and reference zoom is 100%
    When I choose a readable 200 by 100 pixel PNG
    Then the image appears Under and spans 200 by 100 CAD units
    When I set reference zoom to 5%
    Then the image spans 10 by 5 CAD units about the same origin
    When I set reference zoom to 400%
    Then the image spans 800 by 400 CAD units and the drawing retains its scale

  Scenario: Trace an exported hull at its original CAD position
    Given I have a world-unit ShipCAD SVG master of the live hull with viewBox `-8 -20 20 30` in original CAD coordinates
    And Reference is Over at 100%
    When I choose that SVG
    Then the reference spans x = -8 to 12 and y = -20 to 10 in CAD units
    And its hull aligns with the live hull without adding editable geometry

  Scenario: Trace a recognised legacy master over its converted hull
    Given the legacy master has viewBox `-8 -20 20 30` in original artwork coordinates
    When I trace it over the converted hull at 100%
    Then its top-left corner is at (-5.2, -13) WU and it spans 13 by 19.5 WU
    And it aligns with the live hull as an inert reference image

  Scenario: Centre generic SVG artwork
    Given Reference is Off and reference zoom is 100%
    When I choose a readable generic SVG with a 2:1 image aspect ratio
    Then the image appears Under with its bounds centred on the CAD origin and its 2:1 aspect ratio intact

  Scenario: Return to a sketch after choosing Scout during a replacement upload
    Given my uploaded sketch is Over at 200% and another image is decoding
    When I choose Scout and the pending image finishes decoding
    Then Scout stays active
    When I select Uploaded image
    Then the earlier sketch appears Over at 200% without reopening the file picker

  Scenario Outline: Reject an invalid or unreadable replacement
    Given an uploaded image is Over and Practice sky is on
    When I choose <replacement>
    Then the earlier image stays Over, the sky stays on and Choose image reports an error

    Examples:
      | replacement                          |
      | a PNG that the browser cannot decode |
      | a malformed SVG                      |
```
