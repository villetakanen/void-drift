---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-11T17:04:40Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-11T17:05:53Z"
---

# Stage

## Context

Designers use the grid to measure a ship, a schematic or uploaded sketch to trace its shape, and the Practice sky to judge it in flight colours. Placing a guide over the hull keeps it visible while working on an opaque surface.

## Blueprint

The [editor](../spec.md) provides a dedicated Stage sheet in the [workbench dock](../../workbench/side-sheets/spec.md). Its controls are available with every tool.

| Section | Control | New workspace |
| --- | --- | --- |
| Guides | Guides positions the existing centreline at `x = 0` and horizontal datum at `y = 0`. | Under |
| Guides | Grid positions the [view-dependent measurement grid](../view/spec.md). | Under |
| Reference | Reference positions the selected source. | Off |
| Reference | Source selects one fleet schematic or one uploaded image. | Wasp |
| Reference | Reference zoom scales the source around the CAD origin from 20% to 400%, inclusive. | 100% |

Guides, Grid and Reference each take **Off**, **Under** or **Over** independently. Off hides the layer. The stage draws the Under layers, the ship drawing, then the Over layers. On either side of the drawing, the order from bottom to top is Reference, Grid, Guides. Interaction marks, including hover and selection, stay above all three.

Practice sky has its own switch, initially off. When enabled, the [Practice flight sky](../../../game/render/flight-sky/spec.md) fills the stage behind every layer at a stationary camera pose. The stage surface shows while the sky is unavailable.

### Reference sources

Stage traces the Mode A [Wasp](../../../../../packages/mode-a/src/lib/wasp.ts) and [Scout](../../../../../packages/mode-a/src/lib/scout.ts) masters and the current post-0.8 Core [Fighter Mk.2](../../../../../packages/core/src/ships/fighter-mk2.ts) master, including its [visor outline](../../../../../packages/core/src/ships/aegis-visor.ts). Each schematic shows a dashed silhouette and selected interior lines. At 100%, it preserves the master's bow position, beam and origin at one design pixel per CAD unit. When traced master geometry changes, the schematic updates automatically or branch verification fails and names the stale preset.

An uploaded image uses one source pixel per CAD unit at 100%, retains its aspect ratio and shows at reduced opacity. The reference stays centred on the CAD origin and shares the drawing's view transform, including after a stage resize. Reference zoom changes only the reference.

Choosing a source while Reference is Off sets it to Under. Otherwise a source change keeps its position. The native **Choose image** file input accepts one PNG, JPEG or WebP. A successful upload selects that image and replaces the retained sketch. Choosing a source while an upload decodes supersedes the pending upload. An unsupported or unreadable file preserves the current source, previous upload and all settings. Show a short error below the file input and announce it to assistive technology. The next successful upload clears the error.

The editor releases each upload’s object URL exactly once when it discards the upload, replaces the retained sketch or closes.

### Constraints

- Stage settings, the uploaded image and its placement last for the page session. Closing the sheet or switching tools preserves them. Reloading restores the new-workspace settings, including when ShipCAD restores a design.
- All layers pass stage input through. Operating the keyboard-accessible controls preserves the model, active tool, selection and hit-testing. The [flight previews](../../previews/spec.md) retain their own framing and sky.
- Uploaded artwork stays in the browser and outside the model and [SVG master](../../export/spec.md). The stage reuses the prepared Practice sky and decoded image, and the browser scales and blends them under the [render model](../../../game/render/spec.md).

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

  Scenario: Trace above an opaque hull
    Given Reference is Off, Grid is Under and Guides is Over
    When I select Scout and set Reference to Over
    Then the grid shows behind the hull and the Scout schematic shows across it
    And the centrelines cross the schematic beneath the interaction marks

  Scenario: Size an uploaded sketch
    Given Reference is Off and reference zoom is 100%
    When I choose a readable 200 by 100 pixel PNG
    Then the image appears Under and spans 200 by 100 CAD units
    When I set reference zoom to 20%
    Then the image spans 40 by 20 CAD units about the same origin
    When I set reference zoom to 400%
    Then the image spans 800 by 400 CAD units and the drawing retains its scale

  Scenario: Return to a sketch after choosing Scout during a replacement upload
    Given my uploaded sketch is Over at 200% and another image is decoding
    When I choose Scout and the pending image finishes decoding
    Then Scout stays active
    When I select Uploaded image
    Then the earlier sketch appears Over at 200% without reopening the file picker

  Scenario: Reject an unreadable replacement
    Given an uploaded image is Over and Practice sky is on
    When I choose a PNG that the browser cannot decode
    Then the earlier image stays Over, the sky stays on and Choose image reports an error
```
