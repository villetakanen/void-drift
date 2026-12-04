---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-04T08:40:17Z"
verified: []
---

# Backdrop

## Context

Ship designers choose what shows behind the model on the [Editor](../spec.md) stage: the grid for measuring, a reference image for tracing and the Practice sky for judging the model against the game's background.

## Blueprint

Backdrop is the last section of the [Tool options](../tool-options/spec.md) sheet, titled `Backdrop`. It is present with the same controls whichever selection tool is active. The [Side sheet](../../../design-system/side-sheet/spec.md) contract governs collapse, restore, focus and scrolling.

The section holds these controls in this order. Each setting is an independent [`Switch`](../../../design-system/choices/spec.md) named by its label, and every combination of the three is valid.

| Control | In a new workspace | Stage layer |
| --- | --- | --- |
| `Grid` switch | On | The grid and centreline the [Editor](../spec.md) defines. |
| `Reference image` switch | Off, and disabled until an image is chosen | The chosen image, which is ShipCAD's [reference sketch](../../spec.md). |
| `Choose image` file input, directly below the `Reference image` switch | No image | None. |
| `Practice sky` switch | Off | The [Practice flight sky](../../../game/render/flight-sky/spec.md) at a stationary camera pose, covering the whole stage. |

`Choose image` is a native file input; the Design system has no file picker.

The stage draws its layers in this order:

| Bottom to top | Shown when |
| --- | --- |
| Stage surface | Always |
| Practice sky | `Practice sky` is on |
| Reference image | `Reference image` is on |
| Grid and centreline | `Grid` is on |
| Model, selection marks and hover marks | Always |

### Constraints

| Rule | Behaviour |
| --- | --- |
| Display only | Backdrop settings change neither the model, the active mode, the [Selection](../../selection/spec.md) nor stage hit-testing. Stage input passes through every backdrop layer. |
| Previews | The [Previews](../../previews/spec.md) ignore all three settings and keep their own Practice sky. |
| Accepted files | `Choose image` accepts one PNG, JPEG or WebP file. |
| Choosing | A readable image becomes the reference image and turns `Reference image` on. Choosing again replaces the image. |
| Rejected file | A file of another type, or one the browser cannot decode, leaves the reference image and every switch as they were. The section shows a short error below `Choose image` and announces it to assistive technology. The next successful choice clears the error. |
| Placement | A newly chosen image is centred on the CAD origin, keeps its aspect ratio and is sized to fit inside the stage as the stage would show it at 8 CSS px per CAD unit, at the stage's size at that moment and whatever the current [View](../view/spec.md). That size is then fixed in CAD units: the image scales and moves with the grid and the model, so traced outlines stay aligned. Backdrop has no calibration controls. The image shows at reduced opacity, so the grid and the model stay legible over it. |
| Privacy | The image stays in the browser. ShipCAD sends it to no server and keeps it out of the model and the [SVG master](../../export/spec.md). |
| Page session | The reference image, its placement and the three switch states last for the page session. A reload returns the backdrop to the new-workspace values, even when [ShipCAD](../../spec.md#constraints) restores a model draft. |
| Drawing | The stage follows the [render model](../../../game/render/spec.md): it reuses the prepared Practice sky image and the decoded reference image, and the browser scales and blends them. Nothing loops over pixels per frame. |
| Missing sky | While the Practice sky image is unavailable, the stage surface shows in its place. |
| Collapsed sheet | Collapsing the sheet keeps every backdrop setting, the reference image and the stage layers as they are. |
| Keyboard | Every control is reachable and operable from the keyboard with its native keys. Operating one changes neither the mode nor the selection. |

## Scenarios

```gherkin
Feature: Backdrop

  Scenario: Open a new workspace
    Given a new ShipCAD workspace
    When I open the editor
    Then Backdrop is the last section of the Tool options sheet, below the Select Node section
    And Grid is on, Practice sky is off and Reference image is off and disabled
    And the stage shows the grid and centreline behind the model, without a sky or an image

  Scenario: Show the sky, the reference image and the grid together
    Given a reference image is chosen and Grid and Reference image are on
    When I turn Practice sky on
    Then all three switches are on and the Practice sky covers the stage
    And the reference image shows over the sky at reduced opacity
    And the grid and centreline show over the image
    And the model with its selection and hover marks shows over the grid
    And each zoom preview still shows only the ship against its own Practice sky

  Scenario: Turn the grid off
    Given Grid is on and Select Node is active with the nose selected
    When I focus Grid and press Space
    Then the grid lines and the centreline disappear from the stage
    And the model and the nose's selection mark stay where they were
    And Select Node remains active with the nose selected and the model unchanged
    When I click another node on the stage
    Then that node is selected as it would be with the grid showing

  Scenario: Choose a reference image
    Given no reference image is chosen and Reference image is off and disabled
    When I choose a PNG with Choose image
    Then Reference image is enabled and on
    And the image shows centred on the CAD origin, in its own aspect ratio, beneath the grid, as large as fits the stage's size at 8 CSS px per CAD unit
    When I resize the browser window
    Then the image covers the same CAD units as before, centred on the origin, and lines up with the same grid lines
    When I turn Reference image off
    Then the image disappears from the stage and Reference image stays enabled
    When I choose a JPEG with Choose image
    Then the JPEG replaces the PNG and Reference image is on

  Scenario: Reject a file that is not a readable image
    Given a reference image is showing and Practice sky is on
    When I choose a text file, or a PNG the browser cannot decode, with Choose image
    Then the earlier image still shows and every switch keeps its state
    And a short error appears below Choose image
    When I choose a readable WebP
    Then the WebP replaces the earlier image and the error is gone

  Scenario: Reject a file before any image is chosen
    Given no reference image is chosen
    When I choose a file the browser cannot decode with Choose image
    Then Reference image stays off and disabled and a short error appears

  Scenario: Change the backdrop while a tool's options are shown
    Given Select Node is active with two nodes selected and Z height showing their height
    When I turn Practice sky on
    Then the sky appears behind the grid
    And the same two nodes are selected and Z height shows the same value
    When I choose Select Surface on the rail
    Then the first section shows the Surface options and Backdrop below it still shows Practice sky on

  Scenario: Collapse and restore the sheet
    Given Grid is off, Practice sky is on and a reference image is showing
    When I collapse the Tool options sheet
    Then the stage still shows the sky and the image without the grid
    When I restore the sheet
    Then Grid is off, Practice sky is on and Reference image is on

  Scenario: Reload with a saved model draft
    Given the model has autosaved, Grid is off, Practice sky is on and a reference image is showing
    When I reload ShipCAD
    Then Grid is on, Practice sky is off and Reference image is off and disabled
    And the stage shows no reference image
```
