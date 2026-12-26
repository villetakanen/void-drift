---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-26T08:49:27Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-26T08:50:55Z"
---

# Side sheet

## Context

A side sheet keeps related controls and readouts at the edge of the workspace or
preview they affect. In an editor, settings such as Geometry and Layers are
useful while you work, not just before or after. A docked sheet keeps them beside
the workspace so you can adjust a setting and see its effect without leaving the
work. An overlay keeps the preview at its working size while you inspect settings.

Keeping supplementary defaults behind a disclosure makes the primary settings
easier to find.

## Blueprint

**Contract:** [SideSheet](../../../../packages/design-system/src/SideSheet.svelte), [SideSheetDock](../../../../packages/design-system/src/SideSheetDock.svelte), [SideSheetPanel](../../../../packages/design-system/src/SideSheetPanel.svelte), [SideSheetRestore](../../../../packages/design-system/src/SideSheetRestore.svelte) and [SideSheetSection](../../../../packages/design-system/src/SideSheetSection.svelte).

**Usage:** [/lab/ds/tools-and-publications/side-sheet](../../../../packages/design-system-docs/src/content/tools-and-publications/side-sheet.mdx).

### Architecture

The enclosing composition chooses docked or overlay placement and sets the available space. For the CSS size query container, see [Instrument architecture](../instrument/spec.md#architecture).

The calling component supplies the visible `title`, accessible `label` and controls or readouts. It supplies their values, validates edits and applies their effects. Each control follows its own interaction contract.

Both placements accept the same sheet content. Sheet content supplies one or more titled sections in display order. `SideSheetSection` supports static sections and groups with disclosure. A section can contain a [Side sheet list](list/spec.md).

#### Standard

The [standard sheet](https://m3.material.io/components/side-sheets/overview) and the dock participate in flex layout beside the workspace. The CSS custom property `--side-sheet-width` sets the expanded width. Inside the full-height panel, the body fills the space below the header and scrolls vertically.

`SideSheetDock` takes sheets in the supplied order, tracks expansion by ID and renders one narrow shared restore toolbar. Standalone `SideSheet` takes child content and provides its own restore button. New compositions dock on the right. Existing standalone sheets can retain the deprecated `side="left"`.

#### Instrument overlay

The overlay accepts an optional edge. Its positioned ancestor has a defined height and sits outside the scaled drawing. That ancestor forms the CSS containing block for the absolutely positioned pane and backdrop. The backdrop covers the containing block. The pane fills its height and takes `1 / φ²` (about 38.1966%) of its width including padding. Overflow scrolls inside the pane. The pane sits above the Lab backdrop on the raised layer defined in [Surfaces and layers](../surfaces/spec.md).

The overlay manages its open state, trigger, named pane, backdrop and focus return.

## Scenarios

```gherkin
Feature: Side sheet

  Scenario Outline: Inspect primary settings and disclose supplementary defaults
    Given a <placement> sheet is open at the edge of a working preview
    And it contains a static Primary settings section and a collapsed Supplementary defaults group
    When I activate the Supplementary defaults disclosure with <input> without hovering
    Then the disclosure reports expanded and its fields appear inside the sheet
    And the primary settings remain visible in their section
    When I scroll to the bottom of the sheet
    Then the last default is visible inside the sheet and the preview remains visible
    When I edit that default and close the disclosure
    Then it reports collapsed and its fields leave the tab order
    When I reopen it
    Then the field shows my edited value

    Examples:
      | placement | input    |
      | docked    | mouse    |
      | docked    | keyboard |
      | docked    | pen      |
      | overlay   | mouse    |
      | overlay   | keyboard |
      | overlay   | pen      |

  Scenario: Work beside a dock with expanded and collapsed sheets
    Given Geometry is expanded and Layers is collapsed
    When I Tab from the sheet into the workspace and operate a workspace control
    Then the workspace remains visible and responds without a backdrop
    And Geometry stays expanded and Layers stays collapsed

  Scenario: Move focus when collapse hides the focused control
    Given a control inside Geometry has focus
    When Geometry collapses
    Then focus moves to the Geometry restore button
    And the sheet content is hidden and skipped by Tab

  Scenario: Collapse and restore a Standard sheet by keyboard
    Given the expanded Geometry sheet has an edited input and its collapse button has focus
    When I press Enter
    Then focus moves to the restore button whose accessible name includes Geometry
    When I press Enter again
    Then focus returns to the collapse button whose accessible name includes Geometry
    And the input retains its edited value

  Scenario Outline: Keep supplied dock order and share toolbar width across collapse orders
    Given the right dock receives Tool options, Layers and Geometry in that order, all expanded
    When the dock renders
    Then their headers read Geometry, Layers and Tool options from left to right
    When I collapse <first>
    Then the workspace gains the collapsed sheet's width minus one toolbar width
    When I collapse <second>
    Then the toolbar keeps its width and shows Tool options above Layers, with no restore control for Geometry
    And each restore button names its sheet and shows its unchanged title vertically just below its chevron
    And the workspace gains the full width of the second collapsed sheet
    When I restore Tool options
    Then its header shows "Tool options" to the right of Geometry and Layers stays collapsed
    And the toolbar stays to the right of Tool options
    When I restore Layers
    Then Layers returns between Geometry and Tool options and the toolbar takes no space

    Examples:
      | first        | second       |
      | Tool options | Layers       |
      | Layers       | Tool options |

  Scenario Outline: Open, close and resume an overlay edit on either edge
    Given an instrument uses an overlay with <side>
    When the instrument first renders
    Then the pane is closed and the menu button reports collapsed
    When I activate its menu button
    Then the named pane opens on the <edge> edge and the opposite side of the preview remains visible
    And opening the overlay preserves the preview dimensions
    And the pane shows the elevation-3 fill
    And the close button receives focus in the upper corner previously occupied by the menu button
    And both buttons take their accessible names from the sheet title and the menu reports expanded
    When I edit an input without submitting and activate the close button
    Then the pane and backdrop hide and focus returns to the menu, which reports collapsed
    And closing the overlay preserves the preview dimensions
    When I reopen the pane
    Then the input retains its edited value

    Examples:
      | side                  | edge  |
      | no explicit side      | right |
      | its side set to left  | left  |

  Scenario: Dismiss with Escape only from inside the overlay
    Given an open instrument overlay with focus outside the pane
    When I press Escape
    Then the sheet stays open
    When I focus a control inside the pane and press Escape
    Then the sheet closes and focus returns to the menu

  Scenario: Keep the overlay fitted and preserve edits on resize
    Given an open overlay outside a scaled drawing, with overflowing controls and an edited input
    When I resize the positioned containing block
    Then the unscaled pane follows the containing block's full height and proportional width
    And I can scroll to the last control inside the pane without losing the edited value
```
