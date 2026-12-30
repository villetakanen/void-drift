---
generated:
  by: "antigravity/gemini-4-neon"
  at: "2026-12-27T07:15:00Z"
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
work. An overlay keeps the activity at its working dimensions while you inspect
or collapse settings.

Using one standalone sheet across both placements keeps controls familiar and
preserves live state when a composition switches placement. Keeping
supplementary defaults behind a disclosure makes the primary settings easier to
find.

## Blueprint

**Contract:** [SideSheet](../../../../packages/design-system/src/SideSheet.svelte), [SideSheetDock](../../../../packages/design-system/src/SideSheetDock.svelte), [SideSheetPanel](../../../../packages/design-system/src/SideSheetPanel.svelte), [SideSheetRestore](../../../../packages/design-system/src/SideSheetRestore.svelte) and [SideSheetSection](../../../../packages/design-system/src/SideSheetSection.svelte).

**Usage:** [/lab/ds/tools-and-publications/side-sheet](../../../../packages/design-system-docs/src/content/tools-and-publications/side-sheet.mdx).

### Architecture

The enclosing composition chooses `docked` or `overlay` placement on standalone
`SideSheet` and sets the available space. For the parent CSS size query
container, see [Instrument architecture](../instrument/spec.md#architecture).

The calling component supplies the visible `title`, accessible `label` and
controls or readouts. It owns their values, validates edits and applies their
effects. Each control follows its own interaction contract.

Both placements use the same standalone [standard sheet](https://m3.material.io/components/side-sheets/overview)
contract: the same panel surface, header, vertically scrolling body, narrow
vertical restore strip, expanded width (`--side-sheet-width`, bounded by
container width) and mounted panel lifecycle across `placement` changes, with no
backdrop, separate overlay trigger or close button. Sheet content supplies one or more titled
sections in display order. `SideSheetSection` supports static sections and
groups with disclosure. A section can contain a [Side sheet list](list/spec.md).

| Placement | Layout relative to parent container | Stacking and containment |
| --- | --- | --- |
| `docked` (default) | Participates in flex layout beside the workspace or activity; expanding and collapsing resizes the workspace | In normal flow beside the activity |
| `overlay` | Positioned absolutely along the chosen edge (`inset-block: 0`) of its positioned ancestor (such as the parent query container); expanding and collapsing leaves activity dimensions unchanged | Sits above the activity on the raised layer defined in [Surfaces and layers](../surfaces/spec.md), without a backdrop |

An overlay sheet's positioned ancestor has a defined height and sits outside any
scaled drawing, forming the CSS containing block so the sheet follows the
containing block's height without scaling with the drawing.

`SideSheetDock` participates in flex layout on the right beside the workspace.
It takes sheets in outer-to-inner supplied order, tracks expansion by ID and
renders one narrow shared restore toolbar when at least one sheet is collapsed.
New compositions place standalone sheets on the right (`side="right"`). Existing
standalone sheets can retain the deprecated `side="left"` in either placement.

## Scenarios

```gherkin
Feature: Side sheet

  Rule: Standalone sheets share one contract across docked and overlay placements

    Scenario Outline: Render expanded by default and preserve edits across collapse and restore
      Given a standalone <placement> sheet titled Geometry is configured on the <side> edge
      When the sheet first renders
      Then it is expanded with the standard sheet surface, header title and <collapse-chevron> collapse chevron
      And the collapse button's accessible name includes Geometry and it reports expanded
      When I edit an input inside the sheet, focus the collapse button and press Enter
      Then the sheet collapses to its narrow vertical restore strip on the <side> edge
      And focus moves to the restore button, whose accessible name includes Geometry and which reports collapsed
      And the strip shows Geometry vertically below its <restore-chevron> restore chevron
      And the sheet content stays mounted, hidden and skipped by Tab
      When I press Enter again
      Then the sheet expands and focus returns to the collapse button whose accessible name includes Geometry
      And the input retains its edited value

      Examples:
        | placement | side  | collapse-chevron | restore-chevron |
        | docked    | right | ›                | ‹               |
        | docked    | left  | ‹                | ›               |
        | overlay   | right | ›                | ‹               |
        | overlay   | left  | ‹                | ›               |

    Scenario Outline: Move focus to restore when collapse hides the focused control
      Given a standalone <placement> sheet titled Geometry contains a focused control
      When Geometry collapses
      Then focus moves to the Geometry restore button
      And the sheet content is hidden and skipped by Tab

      Examples:
        | placement |
        | docked    |
        | overlay   |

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

    Scenario: Keep mounted state across placement changes
      Given an expanded docked Geometry sheet has an edited input and an expanded collapsible section
      When the enclosing composition switches placement to overlay
      Then the same sheet remains mounted and expanded along the edge with the edited input and expanded disclosure preserved
      And the activity spans the container's full width behind the overlay
      When the enclosing composition switches placement back to docked
      Then the same sheet remains mounted with the edited input and expanded disclosure preserved
      And the activity fits beside the sheet again

  Rule: Placement changes only layout relative to the parent container

    Scenario Outline: Keep activity dimensions unchanged across overlay states without a backdrop
      Given an instrument hosts an overlay sheet on the <side> edge of its positioned query container
      When the instrument renders
      Then the expanded sheet sits on the <side> edge without a backdrop and the opposite side of the activity remains visible
      And the activity keeps the container's full width and height
      When I Tab between the sheet and the activity and operate an activity control
      Then the activity responds directly and the sheet stays expanded
      When I focus a control inside the overlay sheet and press Escape
      Then the sheet stays expanded
      When I collapse the overlay sheet
      Then its vertical restore strip sits on the <side> edge and the activity keeps the exact same width and height
      When I restore the overlay sheet
      Then the sheet expands on the <side> edge and the activity keeps the exact same width and height

      Examples:
        | side  |
        | right |
        | left  |

    Scenario: Keep an overlay fitted to container height and width rules on resize
      Given an expanded overlay sheet sits outside a scaled drawing, with overflowing controls and an edited input
      When I resize the positioned containing block
      Then the unscaled sheet matches the containing block's full height and follows --side-sheet-width bounded by the container width
      And I can scroll to the last control inside the sheet without losing the edited value

  Rule: A dock coordinates multiple right-edge sheets beside a workspace

    Scenario: Work beside a dock with expanded and collapsed sheets
      Given Geometry is expanded and Layers is collapsed
      When I Tab from the sheet into the workspace and operate a workspace control
      Then the workspace remains visible and responds without a backdrop
      And Geometry stays expanded and Layers stays collapsed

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
```
