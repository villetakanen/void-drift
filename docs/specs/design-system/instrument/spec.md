---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-26T07:14:26Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-26T07:15:24Z"
---

# Instrument

## Context

An Instrument is a reusable layout for interactive visualisations. It brings together a live activity, its operating controls and a configuration sheet.

Studies and workbenches share this composition but have different spatial requirements. A study gives the activity the full viewport within a reading flow. A workbench supplies its own bounds. Separating the composition from its host allows both to use the same instrument without coupling the experiment to the surrounding document.

## Blueprint

**Contract:** Public Instrument composition in `@void-drift/design-system`, including the standard docked [Side sheet](../side-sheet/spec.md#standard).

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
      Then the instrument fills the resized area and the live view fits the space beside the sheet
      And I retain my current view of the feature
      And the operating and configuration controls keep their intended size independently of the drawing

      Examples:
        | dimension |
        | width     |
        | height    |

  Rule: Configuration stays beside the live activity

    Scenario Outline: Operate the activity and change its configuration without hover
      Given the viewport is <width> CSS pixels wide and the configuration sheet is expanded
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
```
