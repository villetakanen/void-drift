---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-26T08:49:27Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-26T08:50:55Z"
---

# Instrument

## Context

An Instrument is a reusable layout for interactive visualisations. It brings together a live activity, its operating controls and a configuration sheet.

Studies and workbenches share this composition but have different spatial requirements. A study gives the activity the full viewport within a reading flow. A workbench supplies its own bounds. Separating the composition from its host allows both to use the same instrument without coupling the experiment to the surrounding document.

## Blueprint

**Contract:** [Instrument](../../../../packages/design-system/src/Instrument.svelte) and [InstrumentBand](../../../../packages/design-system/src/InstrumentBand.svelte) compose the activity with the shared [Side sheet](../side-sheet/spec.md) in the placement chosen by the composition.

**Usage:** [/lab/ds/tools-and-publications/instrument-parts](../../../../packages/design-system-docs/src/content/tools-and-publications/instrument-parts.mdx).

### Architecture

The Instrument establishes a CSS size query container within the bounds supplied by its enclosing layout. Its internal layout responds to the available width and height through container queries.

## Scenarios

```gherkin
Feature: Instrument

  Rule: The instrument fills the available space

    Scenario: Operate an instrument between two passages
      Given I am reading the first passage of a document with an instrument between passages
      When I scroll to the instrument
      Then it aligns with the viewport and fills its width and height
      And I can operate the live activity there
      When I continue scrolling
      Then I reach the second passage in the same prose column
      And the document's navigation remains available

    Scenario Outline: Resize the same instrument in a workbench
      Given a workbench hosts the same activity and controls as the document
      When I change the <dimension> of its instrument area while examining a feature in the drawing
      Then the instrument fills the resized area and the live view fits its available space
      And I retain my current view of the feature
      And the operating and configuration controls keep their intended size independently of the drawing

      Examples:
        | dimension |
        | width     |
        | height    |

  Rule: The composition places configuration beside or over the live activity

    Scenario Outline: Operate the activity and change its configuration without hover
      Given the viewport is <width> CSS pixels wide and the docked configuration sheet is expanded
      When I use <input> to change a setting and activate an operating control
      Then I can see the effect in the live view alongside the sheet
      When I collapse the sheet using <input>
      Then the live view expands into the available space and retains my current view
      When I restore the sheet using <input>
      Then the live view fits beside the sheet and retains my current view
      And the controls keep their intended size throughout
      And the restored sheet shows my edited setting

      Examples:
        | width | input    |
        | 1280  | mouse    |
        | 1280  | keyboard |
        | 1280  | pen      |
        | 1600  | mouse    |
        | 1600  | keyboard |
        | 1600  | pen      |

    Scenario: Inspect configuration over a running activity
      Given the instrument uses an overlay and I am examining a feature in the drawing
      When I open the sheet
      Then the uncovered part of the drawing retains its position and scale
      When I close the sheet
      Then the full activity is visible at its original size and my current view is preserved
```
