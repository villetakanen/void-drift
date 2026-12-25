---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-06T13:13:22Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-11-30T05:53:05Z"
---

# Side sheet

## Context

A side sheet keeps related controls and readouts at the edge of the workspace or
preview they affect. In an editor, settings such as Geometry and Layers are
useful while you work, not just before or after. A docked sheet keeps them beside
the workspace so you can adjust a setting and see its effect without leaving the
work. Collapse it when you need the width back.

An instrument preview has a different trade-off: a permanent column would shrink
the preview even when no one is adjusting it. The overlay gives those controls
a place to open on demand and gives the full preview back when it closes.

## Blueprint

A side sheet holds supplementary controls and readouts at the edge of its host.

### Architecture

Hosts own placement, available size, content and its values, validation and effects. They supply the visible title and accessible sheet name; each contained control keeps its own interaction contract.

| Variant | Current source and responsibility | Live example |
| --- | --- | --- |
| [Standard](https://m3.material.io/components/side-sheets/overview) | The [Design system](../spec.md) provides [`SideSheetDock`](../../../../packages/design-system/src/SideSheetDock.svelte), which owns each docked sheet's expanded state and renders one toolbar per dock when needed. [`SideSheet`](../../../../packages/design-system/src/SideSheet.svelte) works standalone with its own restore control. | [Side sheet](/lab/ds/tools-and-publications/side-sheet) |
| Instrument overlay | The parameter sheet in the [Motion instrument](../../lab/motion-instrument/spec.md#comparing-and-reading-paths) owns open state, the trigger, the named pane and its scrolling, the backdrop and focus return. The shell supplies the [live example component](../../../../apps/web/src/components/lab/InstrumentPartsExample.svelte) to the docs. | [Instrument parts](/lab/ds/tools-and-publications/instrument-parts#parameter-side-sheet) |

### Constraints

#### Standard

A titled section can contain a [Side sheet list](list/spec.md).

| Area | Rule |
| --- | --- |
| Placement | Hosts can dock multiple named sheets beside a workspace. New compositions dock only on the right; deprecated `side="left"` remains available to existing compositions without requiring migration. |
| Expanded sheets | Keep their relative dock order and show their supplied titles in their headers. On the right dock, the host supplies sheets from outermost to innermost: the first expanded sheet in supplied order is rightmost among the expanded sheets. The body fills the height below the header and scrolls as needed to reach all controls in one or more titled sections, in host-supplied order. |
| Workspace | Remains visible and interactive without a backdrop or focus trap. Working in it does not change any sheet's expanded state. |
| Collapse and restore | Each sheet toggles independently. Collapsed content is hidden and skipped by Tab without losing content or input state. The collapse and restore buttons are named for the sheet. If collapsing hides or removes the focused element, focus moves to that sheet's restore button; restoring from that button focuses the collapse button. |

All collapsed right-docked sheets in a workspace share one narrow restore toolbar at the right edge of the layout, beyond any expanded sheets. The toolbar takes no space when empty and has the same width for any nonzero number of controls. The workspace gains the width released by collapse, minus any space the toolbar needs. Restore chevrons stack top to bottom in supplied sheet order, skipping expanded sheets, regardless of collapse order. Each title appears vertically, unchanged, directly below its chevron.

#### Instrument overlay

Lab and study hosts place the sheet in a positioned container with a defined height, outside any scaled drawing. The pane fits the host at full height and `1 / φ²` (about 38.1966%) of its width, including padding. Overflow scrolls inside the pane. The pane uses the elevation-3 fill and raised layer above the Lab backdrop that covers the host, per [Surfaces and layers](../surfaces/spec.md).

The sheet starts closed. It defaults to the right edge; the host can choose left. The menu and close buttons share the upper corner on that edge, with names derived from the supplied title.

## Scenarios

```gherkin
Feature: Side sheet

  Scenario: Collapse and restore a Standard sheet by keyboard
    Given the expanded Geometry sheet has an edited input and its collapse button has focus
    When I press Enter
    Then focus moves to the Geometry restore button
    When I press Enter again
    Then focus returns to the Geometry collapse button
    And the input retains its edited value

  Scenario Outline: Keep supplied dock order and share toolbar width across collapse orders
    Given the host supplies Tool options, Layers and Geometry to the right dock in that order, all expanded
    When the dock renders
    Then the sheets appear left to right as Geometry, Layers and Tool options
    When I collapse <first>
    Then the workspace gains the collapsed sheet's width minus one toolbar width
    When I collapse <second>
    Then the toolbar keeps its width and shows Tool options above Layers, with no restore control for Geometry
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
    Given a closed instrument overlay with <side>
    When I activate its menu button
    Then the named pane opens on the <edge> edge and the opposite side of the preview remains visible
    And the close button receives focus and the menu reports expanded
    When I edit an input without submitting and activate the close button
    Then the pane and backdrop hide and focus returns to the menu, which reports collapsed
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
    When I resize the positioned host
    Then the unscaled pane follows the host's full height and proportional width
    And I can scroll to the last control inside the pane without losing the edited value
```
