---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-03T10:37:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-03T10:45:37Z"
---

# Documentation layout

## Context

Readers move between the Design system overview and individual references. A fixed shell keeps navigation in the same place and puts explanations and live examples together in the document.

## Blueprint

### Architecture

The [Design system](../spec.md) collection route wraps each rendered MDX entry, including the overview, exactly once in `DesignSystemLayout`. The layout places a full-width [Page header](../page-header/spec.md) above the [Tray](../tray/spec.md) and main document, with no shell inspector. Entry identity and navigation state vary without changing this structure.

The shell applies the shared [Documents grid](../documents-grid/spec.md) once to `main` or its content wrapper. The grid governs placement within the document, not the shell. The shell applies [Typography’s prose rules](../typography/spec.md#rules) on every page, without opt-in.

The layout supplies Tray’s `activeHref` from the current path. It selects the most specific eligible destination that matches the path exactly or as a slash-delimited prefix. Only Overview and published Design system destinations are eligible.

The overview catalog and Tray group published entries by collection metadata. Entries without
an explicit category stay in Components, except Overview, which is the standalone first Tray
link. Game art is separate from Components and includes [Facet shade ramps](../facet-shade-ramps/spec.md).
Entries retain their relative display order within each group. The Lab index lists
published entries in its Design system section.

The overview catalog and Tray list [Color Token](../color-token/spec.md) under Helpers.

### Constraints

- Every entry supplies authored prose in its main document; it may embed live specimens alongside that prose. Supplementary details belong in the document, not in shell chrome.
- Entries supply document content only. They neither instantiate the shell nor configure it through presentation flags, shell classes or named shell slots.

## Scenarios

```gherkin
Feature: Documentation layout

  Scenario: Read details in the shared shell
    Given Overview, Logomark and Typography are published collection entries
    When I open each page
    Then each renders one full-width Page header above the Tray and main document, with no inspector rail
    And Logomark explains its mark conversion in the main document
    And Typography describes its type and Canvas references in the main document

  Scenario: Browse Design system documentation
    Given I am on the overview at /lab/ds
    When I inspect the labelled tray navigation
    Then the first link is Overview to /lab/ds, and only Overview is marked current
    And the Components group lists its published entries, excluding Overview
    And the tray has no footer links
    When I follow Tray to /lab/ds/tray
    Then only Tray is marked current

  Scenario: Find Facet shade ramps
    Given Facet shade ramps is published in the collection
    When I browse the overview catalog and the Design system Tray
    Then both list Facet shade ramps under Game art, not Components
    And other published entries retain their grouping and relative order
    When I browse the Lab index
    Then its Design system section lists Facet shade ramps
    When I follow the Facet shade ramps link in the Tray
    Then only that link is marked current and /lab/ds/lch-colour-scales opens in the shared documentation layout
```
