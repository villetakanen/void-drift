---
generated:
  by: claude-code/claude-fable-5-2
  at: "2026-11-29T20:15:12Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-11-29T19:02:21Z"
---

# Side sheet

## Context

Tool makers need to put settings and readouts beside an editable workspace or
over an instrument preview. This component belongs to the [Design system](../spec.md).

## Blueprint

A side sheet holds supplementary controls and readouts at the edge of its host.

### Architecture

Hosts provide a visible title, an accessible name and the sheet content. They
own the content's values, validation and effects. Each contained control
retains its own interaction contract.

| Variant | Placement | Design system reference |
| --- | --- | --- |
| [Standard](https://m3.material.io/components/side-sheets/overview) | Beside the workspace in the host layout. The workspace stays visible and interactive. | `/lab/ds/side-sheet` demonstrates multiple sections and independently collapsible sheets. |
| Instrument overlay | Over an instrument preview, with a backdrop. Closing reveals the full preview. | `/lab/ds/instrument-parts` demonstrates the shared instrument component, including opening, dismissal, sizing and scrolling. |

### Constraints

#### Standard

- A sheet groups controls into one or more titled sections in host-supplied order.
  Its content scrolls when needed to reach all controls. The content area
  fills the sheet's height below its header, so host content can size to it.
- A host can place more than one named standard sheet in its layout. The host
  owns placement and available size.
- Each sheet can collapse independently to a narrow strip at its docked edge.
  The workspace uses the width released by the sheet. The sheet's content is
  hidden and out of the keyboard tab order. The collapse and restore buttons
  are named for the sheet. If collapsing removes the focused element, focus
  moves to the restore button. Restoring from that button focuses the collapse
  button and preserves the sheet's input state.
- The sheet stays alongside the workspace without a backdrop or a focus trap.
  Working in the workspace leaves the sheet's expanded state unchanged.

#### Instrument overlay

- [SideSheet.svelte](../../../../apps/web/src/components/lab/instrument/SideSheet.svelte)
  owns its open state, trigger, backdrop, named pane, scrolling and focus return.
  Lab and study hosts use it in a positioned container with a defined height,
  outside any scaled drawing.
- The sheet starts closed. Its side defaults to right. A host may choose left.
  The menu and close button share the upper corner on that side and use names
  derived from the host-supplied title.
- The open sheet overlays the chosen edge at full height. Its width including
  padding is the smaller golden-ratio share of the host
  (`1 / φ² ≈ 38.1966%`). A backdrop covers the host behind the sheet and
  overflow scrolls inside the pane.
- The sheet uses the elevation-3 fill, Lab backdrop and raised layer from the
  [surface contract](../surfaces/spec.md).

## Scenarios

```gherkin
Feature: Side sheet

  Scenario: Use tool options alongside the workspace
    Given a standard sheet with separate Geometry and View sections
    When I edit the workspace
    Then the sheet remains open beside it
    And its controls remain grouped under Geometry and View in the supplied order

  Scenario: Collapse and restore one sheet independently
    Given Geometry and Layers sheets are both open and Geometry has an edited input
    When I activate the focused Geometry collapse button
    Then Geometry becomes a narrow edge strip with a named restore button
    And focus moves to that restore button
    And the workspace gains the width released by Geometry
    And its content is hidden and skipped in keyboard navigation
    And Layers remains open and usable
    When I activate the named Geometry restore control using the keyboard
    Then Geometry reopens with the edited input value
    And focus moves to its collapse button
    And Layers remains open

  Scenario: Choose the left edge
    Given a study hosts an instrument overlay sheet with side set to left
    When I open its upper-left menu button
    Then the sheet overlays the left edge and leaves the right side visible
    And closing returns focus to the upper-left menu button
    And hosts without an explicit side retain the right-hand sheet

  Scenario: Open and close the parameter pane
    Given an instrument with its parameter sheet closed
    When I activate its upper-right menu button
    Then the named pane overlays the host and its close button receives focus
    And the menu reports the sheet as expanded
    When I activate the close button
    Then the pane and backdrop are hidden and focus returns to the menu
    And the menu reports the sheet as collapsed

  Scenario: Dismiss from inside the sheet
    Given an open instrument overlay sheet with focus on one of its controls
    When I press Escape
    Then the sheet closes and focus returns to the menu

  Scenario: Retain host keyboard handling
    Given an open instrument overlay sheet with focus outside it
    When I press Escape
    Then the sheet remains open

  Scenario: Follow the host and reach overflowing controls
    Given an overlay sheet beside a scaled instrument drawing with overflowing controls and an edited input
    When I resize its positioned host
    Then the unscaled sheet follows the host's full height and 38.1966% width
    And I can scroll within the pane to reach its last control
    And the input retains its edited value

  Scenario: Preserve an unfinished edit
    Given an open instrument overlay sheet containing an edited, unsubmitted input
    When I close the sheet and open it again
    Then that input retains its edited value
```
