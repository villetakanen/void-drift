---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-21T14:42:39Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-21T15:25:10Z"
---

# Documentation layout

## Context

At `/lab/ds`, the Design system shows a list of guides beside the open guide. The list stays in view so readers can move between examples without returning to an index.

## Blueprint

### Architecture

The [Design system](../spec.md) collection route wraps each rendered MDX entry, including Overview, exactly once in `DesignSystemLayout`. Entries supply document content only. They neither instantiate the shell nor configure it through presentation flags, shell classes or named shell slots.

The layout composes [Page header](../page-header/spec.md) and [Tray](../tray/spec.md), supplying Tray’s `activeHref` by choosing the most specific published Design system destination whose URL equals the current path or prefixes it at a slash boundary. It applies the [Documents grid](../documents-grid/spec.md) once to `main` or its content wrapper and applies [Typography’s prose rules](../typography/spec.md#rules) to every entry without opt-in.

## Scenarios

```gherkin
Feature: Documentation layout

  Rule: The Tray lists each guide under its primary catalogue heading

    Scenario: Browse by task
      Given the collection contains published references
      When I browse the Design system Tray
      Then each reference appears once under its primary heading
      And references within each group retain their collection display order
      And I find the following groups in order for these tasks:
        | group                   | task                                                  |
        | Foundations             | Establish shared colour, type and surfaces            |
        | Game · Game interface   | Issue commands, make choices and read results         |
        | Game · Flight interface | Operate controls and read feedback in flight          |
        | Game · Game art         | Make ships and phenomena legible at flight scale      |
        | Sites · Editorial       | Help readers navigate and understand a publication    |
        | Sites · Workbench       | Inspect, edit and compare precisely                   |
        | Internals               | Write guides, stage specimens and inspect definitions |
      And the trailing Internals group is visually quieter and includes Component frame, Color Token and TokenTable

    Scenario: Enter through Overview
      Given I am at /lab/ds
      When I read Overview and its labelled Design system Tray
      Then Overview gives a short introduction without repeating the catalogue
      And Overview is the standalone first Tray link, before Foundations
      And the Tray has no footer links

    Scenario Outline: Locate a guide for a specific task
      Given I need to <task>
      When I look under <group> in the Tray
      Then I find <guide> there

      Examples:
        | task                         | group                 | guide                                          |
        | choose a fixed zoom level    | Game · Game interface | Choices, with SegmentedControl                 |
        | give the Hangar a heading    | Sites · Editorial     | Page header                                    |
        | shade a ship hull            | Game · Game art       | Facet shade ramps at /lab/ds/lch-colour-scales |
        | compare Design system tokens | Internals             | TokenTable                                     |

  Rule: The Tray marks only the most specific published destination covering the path

    Scenario Outline: Match whole path segments
      Given Overview and Tray are published and no deeper destination matches <path>
      When the layout selects the current link for <path>
      Then only <link> is marked current

      Examples:
        | path                 | link     |
        | /lab/ds              | Overview |
        | /lab/ds/tray         | Tray     |
        | /lab/ds/tray/example | Tray     |
        | /lab/ds/tray-example | Overview |

    Scenario Outline: Reach every destination at supported desktop widths
      Given my viewport is <width> CSS pixels wide
      When I open each published Design system destination from the Tray
      Then each destination is reachable and only its link is current in the Design system Tray

      Examples:
        | width |
        | 1280  |
        | 1600  |

  Rule: Every entry uses the same shell and keeps its explanations in the document

    Scenario: Read Overview and individual guides
      Given the published Logomark guide explains mark conversion
      And the published Typography guide includes type and Canvas references
      When I open Overview and each guide
      Then one full-width Page header spans the Tray and main document below it
      And each page shows its authored prose in the main document alongside any embedded live specimens
      And there is no shell inspector rail
```
